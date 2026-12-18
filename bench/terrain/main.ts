// The page the benchmark runs in: `bench.run(name, frames)` builds a scene and
// draws it along a path, timing the CPU and (where the driver allows) the GPU.
import { Camera, CanvasViewport, DependencyManager, Engine, RenderQuality } from '../../src';
import { build, SCENES } from './scenes';

const canvas = document.querySelector('canvas')!;
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' })!;
const WARM_UP = 40;

new DependencyManager().registerDependencies();
gl.clearColor(0.6, 0.75, 0.9, 1);
gl.viewport(0, 0, canvas.width, canvas.height);
CanvasViewport.rendererWidth = canvas.width;
CanvasViewport.rendererHeight = canvas.height;

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
const median = (v: number[]) => +(v.sort((a, b) => a - b)[v.length >> 1] ?? NaN).toFixed(2);

/** How many GL calls `work` makes. */
function callsIn(work: () => void): number {
  let calls = 0;
  const proto = WebGL2RenderingContext.prototype as unknown as Record<string, unknown>, own = gl as unknown as Record<string, unknown>;
  const names = Object.getOwnPropertyNames(proto).filter((k) => typeof Object.getOwnPropertyDescriptor(proto, k)!.value === 'function');
  for (const k of names) own[k] = (...a: unknown[]) => { calls++; return (proto[k] as (...b: unknown[]) => unknown).apply(gl, a); };
  work();
  for (const k of names) delete own[k];
  return calls;
}

async function run(name: string, frames: number) {
  const options = SCENES.find((s) => s.name === name)!;
  const camera = new Camera();
  Object.assign(camera, { fieldOfView: 55, nearPlane: 0.3, farPlane: 2500, aspectRatio: canvas.width / canvas.height });
  camera.initialize();
  Camera.setMainCamera(camera);
  const { scene, place } = build(gl, options), engine = new Engine();
  engine.initialize(canvas);
  engine.loadScene(scene);
  scene.renderPipeline.settings.applyQuality(RenderQuality.High);
  scene.isRunning = true;
  place(0);
  const frame = () => { engine.update(1 / 60); engine.render(); };
  // Textures, props and programs arrive, and the plants are built.
  for (let i = 0; i < WARM_UP; i++) { frame(); await new Promise((r) => setTimeout(r, 15)); }

  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), queries: WebGLQuery[] = [], cpu: number[] = [], pixel = new Uint8Array(4);
  for (let i = 0; i < frames; i++) {
    await nextFrame();
    place(i / frames);
    const query = timer ? gl.createQuery()! : null;
    const start = performance.now();
    engine.update(1 / 60);
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    engine.render();
    if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(query); }
    cpu.push(performance.now() - start);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // the GPU has finished before the next one starts
  }
  await new Promise((r) => setTimeout(r, 150));
  const gpu = queries.filter((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)).map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
  const calls = callsIn(frame), error = gl.getError();
  return { cpu: median(cpu), gpu: gpu.length ? median(gpu) : null, calls, error, groups: scene.renderPipeline.stats.groups, picture: (frame(), canvas.toDataURL('image/jpeg', 0.8)) };
}

Object.assign(window, { bench: { run, scenes: SCENES.map((s) => s.name) } });
