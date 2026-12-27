// The page the particle benchmark runs in: `bench.run(name, frames)` fills a
// system and times a frame's update and drawing.
import {
  Camera, CanvasViewport, DependencyManager, DirectionalLight, Engine, ParticleBlending, ParticleKind, ParticleShapeType, ParticleSystemBehaviour,
  ParticleValues, RenderQuality, Scene, SceneEntity,
} from '../../src';

const canvas = document.querySelector('canvas')!;
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' })!;
new DependencyManager().registerDependencies();
gl.viewport(0, 0, canvas.width, canvas.height);
CanvasViewport.rendererWidth = canvas.width;
CanvasViewport.rendererHeight = canvas.height;

interface BenchScene { name: string; count: number; set(p: ParticleSystemBehaviour): void }
const SCENES: BenchScene[] = [
  { name: 'images', count: 10_000, set: () => {} },
  { name: 'additive', count: 10_000, set: (p) => { p.blending = ParticleBlending.Additive; } },
  { name: 'looks', count: 10_000, set: (p) => { p.lit = true; p.softness = 1; p.noise.enabled = true; Object.assign(p.frames, { columns: 4, rows: 4, blend: true }); } },
  { name: 'floor', count: 10_000, set: (p) => { p.forces.gravity = 1; p.collision.enabled = true; p.collision.height = -2; } },
  { name: 'trails', count: 1_000, set: (p) => { p.trails.enabled = true; } },
  { name: 'models', count: 2_000, set: (p) => { p.kind = ParticleKind.Model; } },
];

const median = (v: number[]) => +(v.sort((a, b) => a - b)[v.length >> 1] ?? NaN).toFixed(2);

async function run(name: string, frames: number) {
  const { count, set } = SCENES.find((s) => s.name === name)!, scene = new Scene(), camera = new Camera(), engine = new Engine();
  scene.setGlRenderingContext(gl);
  Object.assign(camera, { fieldOfView: 55, nearPlane: 0.3, farPlane: 500, aspectRatio: canvas.width / canvas.height });
  camera.transform.setLocalPosition(0, 6, 26);
  camera.transform.lookAt([0, 4, 0]);
  camera.initialize();
  camera.refreshMatrices();
  Camera.setMainCamera(camera);
  const sun = new DirectionalLight('Sun');
  sun.transform.setLocalPosition(8, 12, 10);
  sun.transform.lookAt([0, 0, 0]);
  scene.addEntity(sun);

  const entity = new SceneEntity('Particles'), p = new ParticleSystemBehaviour(gl);
  set(p);
  p.seed = 1;
  p.maxParticles = count;
  p.prewarm = true;
  // A little more than there is room for: always full.
  p.emission.rate = ParticleValues.constant((count / 4) * 1.1);
  p.start.life = ParticleValues.constant(4);
  p.start.spinZ = ParticleValues.range(-90, 90);
  p.shape.type = ParticleShapeType.Box;
  Object.assign(p.shape, { width: 24, height: 4, depth: 10 });
  p.sizeOverLife.enabled = p.colorOverLife.enabled = true;
  entity.addBehaviour(p);
  scene.addEntity(entity);
  engine.initialize(canvas);
  engine.loadScene(scene);
  scene.renderPipeline.settings.applyQuality(RenderQuality.High);
  scene.isRunning = true;
  for (let i = 0; i < 40; i++) { engine.update(1 / 60); engine.render(); await new Promise((r) => setTimeout(r, 15)); }

  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), queries: WebGLQuery[] = [], update: number[] = [], draw: number[] = [], pixel = new Uint8Array(4);
  for (let i = 0; i < frames; i++) {
    await new Promise((r) => requestAnimationFrame(r));
    const query = timer ? gl.createQuery()! : null, start = performance.now();
    engine.update(1 / 60);
    const updated = performance.now();
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    engine.render();
    if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(query); }
    update.push(updated - start);
    draw.push(performance.now() - updated);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // the GPU has finished before the next one starts
  }
  await new Promise((r) => setTimeout(r, 150));
  const gpu = queries.filter((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)).map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
  return { count: p.count, update: median(update), draw: median(draw), gpu: gpu.length ? median(gpu) : null, error: gl.getError(), picture: (engine.render(), canvas.toDataURL('image/jpeg', 0.8)) };
}

Object.assign(window, { bench: { run, scenes: SCENES.map((s) => s.name) } });
