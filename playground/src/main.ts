// Omega Playground: demo scenes built on the engine's source (../../src), to
// try a change without opening another project. Pick a scene on the left; its
// controls are on the right. The scene in the URL hash (#physics) is kept on reload.
import RAPIER from '@dimforge/rapier3d-compat';
import { mat4, vec3, vec4 } from 'gl-matrix';
import {
  Camera, CanvasViewport, Color, DefaultResourceLoader, DependencyManager, Engine, PhysicsWorld, Pointer, RapierBackend,
  RenderPipelineSettings, RenderQuality, Resources, Scene, ToneMapping,
} from '../../src';
import { Ctx, DemoScene, Orbit, Panel } from './kit';
import { Pinch } from './pinch';
import { Sheets } from './sheets';
import { lightsScene } from './scenes/lights';
import { physicsScene } from './scenes/physics';
import { terrainScene } from './scenes/terrain';
import { textScene } from './scenes/text';
import { uiScene } from './scenes/ui';
import { reflectionsScene } from './scenes/reflections';
import { waterScene } from './scenes/water';
import { particlesScene } from './scenes/particles';
import { particleEventsScene } from './scenes/particle-events';
import { particleLooksScene } from './scenes/particle-looks';
import { postProcessingScene } from './scenes/post-processing';
import { shaderGraphScene } from './scenes/shader-graph';

const SCENES: DemoScene[] = [lightsScene, physicsScene, terrainScene, textScene, uiScene, waterScene, reflectionsScene, particlesScene, particleLooksScene, particleEventsScene, postProcessingScene, shaderGraphScene];

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('view') as HTMLCanvasElement;
const panel = new Panel($('controls'));
const sheets = new Sheets();

// ---- Errors on screen, so a broken shader or a throw in a scene is seen at once ----
const errors: string[] = [];
function report(text: string): void {
  errors.push(text);
  const el = $('error');
  el.style.display = 'block';
  el.textContent = errors.slice(-8).join('\n\n');
}
const consoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  consoleError(...args);
  report(args.map((a) => (a instanceof Error ? a.stack ?? a.message : String(a))).join(' ').slice(0, 1500));
};
window.addEventListener('error', (e) => report(e.error?.stack ?? e.message));
window.addEventListener('unhandledrejection', (e) => report(String((e as PromiseRejectionEvent).reason?.stack ?? (e as PromiseRejectionEvent).reason)));
$('error').addEventListener('click', () => { errors.length = 0; $('error').style.display = 'none'; });

// ---- GL, resources, camera, engine ----
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
if (!gl) throw new Error('This browser has no WebGL 2.');
new DependencyManager().registerDependencies();
Resources.setLoader(new DefaultResourceLoader(async (uri) => uri));
Resources.for(gl);

const camera = new Camera();
camera.name = 'Playground camera';
camera.fieldOfView = 55;
camera.nearPlane = 0.1;
camera.farPlane = 2000;
camera.initialize();
Camera.setMainCamera(camera);

const engine = new Engine();
engine.initialize(canvas);
const quality = RenderPipelineSettings.suggestedQuality(gl);

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width === w && canvas.height === h) return;
  canvas.width = w;
  canvas.height = h;
  gl!.viewport(0, 0, w, h);
  CanvasViewport.rendererWidth = w;
  CanvasViewport.rendererHeight = h;
  camera.aspectRatio = w / h;
  camera.updateProjectionMatrix();
}

// ---- Orbit camera ----
const orbit: Orbit = { yaw: 0, pitch: 0.4, distance: 30, target: vec3.create() };
const eye = vec3.create();
const view = mat4.create();
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

function placeCamera(dt: number): void {
  orbit.pitch = clamp(orbit.pitch, -1.45, 1.45);
  const { yaw, pitch, distance, target } = orbit;
  // Over ground (the terrain): the target glides to the ground's height.
  const under = current?.groundAt?.(target[0], target[2]);
  if (under !== undefined) target[1] += (under - target[1]) * Math.min(1, dt * 6);
  vec3.set(eye,
    target[0] + Math.cos(pitch) * Math.sin(yaw) * distance,
    target[1] + Math.sin(pitch) * distance,
    target[2] + Math.cos(pitch) * Math.cos(yaw) * distance);
  // And the eye stays above it.
  const ground = current?.groundAt?.(eye[0], eye[2]);
  if (ground !== undefined && eye[1] < ground + 2) eye[1] = ground + 2;
  camera.transform.setLocalPosition(eye[0], eye[1], eye[2]);
  camera.transform.lookAt(target);
  mat4.lookAt(view, eye, target, [0, 1, 0]);
}

function rayAt(px: number, py: number): { origin: vec3; dir: vec3 } {
  const r = canvas.getBoundingClientRect();
  const x = ((px - r.left) / r.width) * 2 - 1, y = 1 - ((py - r.top) / r.height) * 2;
  const inv = mat4.invert(mat4.create(), mat4.multiply(mat4.create(), camera.projectionMatrix, view))!;
  const far = vec4.transformMat4(vec4.create(), [x, y, 1, 1], inv);
  const to = vec3.fromValues(far[0] / far[3], far[1] / far[3], far[2] / far[3]);
  return { origin: vec3.clone(eye), dir: vec3.normalize(vec3.create(), vec3.sub(vec3.create(), to, eye)) };
}

/** Moves the target in the ground plane, along the camera's own right and forward. */
function moveTarget(right: number, forward: number): void {
  const s = Math.sin(orbit.yaw), c = Math.cos(orbit.yaw);
  orbit.target[0] += c * right - s * forward;
  orbit.target[2] += -s * right - c * forward;
}

function pan(dx: number, dy: number): void {
  const k = orbit.distance * 0.0016;
  moveTarget(-dx * k, dy * k);
}

function zoom(by: number): void {
  orbit.distance = clamp(orbit.distance * by, 1.5, 1500);
}

const pinch = new Pinch();
let drag: { x: number; y: number; pan: boolean; moved: number } | null = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (Pointer.overUi) return; // the engine's own listener came first
  canvas.focus();
  canvas.setPointerCapture(e.pointerId);
  sheets.close();
  pinch.down(e);
  if (pinch.active) {
    drag = null;
    return;
  }
  drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey, moved: 0 };
});
canvas.addEventListener('pointermove', (e) => {
  const fingers = pinch.move(e);
  if (fingers) {
    zoom(1 / fingers.spread);
    pan(fingers.dx, fingers.dy);
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.pan) {
    pan(dx, dy);
  } else {
    orbit.yaw -= dx * 0.006;
    orbit.pitch += dy * 0.006;
  }
});
canvas.addEventListener('pointercancel', (e) => {
  pinch.up(e);
  drag = null;
});
canvas.addEventListener('pointerup', (e) => {
  pinch.up(e);
  if (drag && drag.moved < 5 && e.button === 0 && !e.shiftKey) current?.click?.(e.clientX, e.clientY);
  drag = null;
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom(Math.exp(e.deltaY * 0.001));
}, { passive: false });

const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'SELECT') return;
  keys.add(e.key.toLowerCase());
  if (e.key === 'f' && current) resetView(current);
  if (e.key === 'r' && current) void open(current);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

function moveByKeys(dt: number): void {
  const k = orbit.distance * 0.8 * dt * (keys.has('shift') ? 3 : 1);
  const f = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
  const r = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
  const u = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0);
  if (f || r) moveTarget(r * k, f * k);
  if (u) orbit.target[1] += u * k;
}

function resetView(s: DemoScene): void {
  orbit.yaw = s.view.yaw;
  orbit.pitch = s.view.pitch;
  orbit.distance = s.view.distance;
  vec3.set(orbit.target, ...s.view.target);
}

// ---- Scenes ----
let current: DemoScene | null = null;
let scene: Scene | null = null;
let world: PhysicsWorld | null = null;
let opening = 0;
let time = 0;
/** The background: set again before each frame, since passes change the GL clear colour. */
let sky: [number, number, number] = [0.08, 0.09, 0.12];

function sceneList(): void {
  const list = $('scene-list');
  list.innerHTML = '';
  for (const s of SCENES) {
    const b = document.createElement('button');
    b.innerHTML = `<b>${s.title}</b><small>${s.subtitle}</small>`;
    b.classList.toggle('on', s === current);
    b.addEventListener('click', () => {
      sheets.close();
      void open(s);
    });
    list.appendChild(b);
  }
}

function closeScene(): void {
  current?.dispose?.();
  world?.destroy();
  world = null;
  scene?.destroy();
  scene = null;
}

async function open(s: DemoScene): Promise<void> {
  const token = ++opening;
  closeScene();
  current = s;
  history.replaceState(null, '', `#${s.id}`);
  sceneList();
  panel.clear();
  resetView(s);
  time = 0;

  const next = new Scene();
  next.name = s.title;
  next.setGlRenderingContext(gl!);
  const settings = next.renderPipeline.settings;
  settings.applyQuality(quality);
  settings.toneMapping = ToneMapping.ACES;
  let made = null as PhysicsWorld | null;
  const ctx: Ctx = {
    gl: gl!, scene: next, camera, orbit, ui: panel, rayAt,
    async physics() {
      if (!made) {
        made = new PhysicsWorld(await RapierBackend.load(RAPIER), { fixedTimeStep: 1 / 60, maxSubSteps: 4 });
        next.addBehaviour(made);
      }
      return made;
    },
    setSky(r, g, b) {
      // The engine works in linear light and shows sRGB: take the colour as seen, and store it linear.
      sky = [r, g, b].map((c) => Math.pow(c, 2.2)) as [number, number, number];
      next.sceneFog.color = new Color(sky[0], sky[1], sky[2], 1);
    },
  };
  ctx.setSky(0.08, 0.09, 0.12);
  next.sceneFog.enabled = false; // a scene turns it on if it wants it
  await s.build(ctx);
  if (token !== opening) { (made as PhysicsWorld | null)?.destroy(); next.destroy(); return; } // another scene was picked meanwhile
  scene = next;
  world = made;
  engine.loadScene(next);
  next.isRunning = true;
  commonControls(next);
}

/** Controls every scene has, at the bottom of its panel. */
function commonControls(s: Scene): void {
  const settings = s.renderPipeline.settings;
  panel.group('Render');
  panel.select('Quality', quality as number, [[RenderQuality.Low, 'Low'], [RenderQuality.Medium, 'Medium'], [RenderQuality.High, 'High']], (q) => s.applyQuality(q as RenderQuality));
  panel.select('Tone mapping', settings.toneMapping as number, [[ToneMapping.None, 'None'], [ToneMapping.ACES, 'ACES']], (t) => (settings.toneMapping = t as ToneMapping));
  panel.slider('Exposure', settings.exposure.value, 0.2, 3, 0.05, (v) => (settings.exposure.value = v));
  panel.check('Shadows', settings.shadowsEnabled, (v) => (settings.shadowsEnabled = v));
}

// ---- The loop ----
let last = 0, fpsTime = 0, fpsFrames = 0;
function frame(now: number): void {
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
  last = now;
  resize();
  moveByKeys(dt);
  placeCamera(dt);
  if (scene && current) {
    time += dt;
    try {
      current.update?.(dt, time);
      engine.update(dt);
      gl!.clearColor(sky[0], sky[1], sky[2], 1);
      engine.render();
    } catch (e) {
      report(String((e as Error).stack ?? e));
    }
  }
  fpsFrames++;
  fpsTime += dt;
  if (fpsTime >= 0.5) {
    const n = scene?.objects.length ?? 0;
    $('stats').textContent = `${Math.round(fpsFrames / fpsTime)} fps · ${n} entities`;
    fpsFrames = 0;
    fpsTime = 0;
  }
  requestAnimationFrame(frame);
}

resize();
const fromHash = SCENES.find((s) => s.id === location.hash.slice(1)) ?? SCENES[0];
open(fromHash).then(() => $('loading').classList.add('done'));
requestAnimationFrame(frame);
(window as any).playground = { get scene() { return scene; }, get current() { return current; }, open: (id: string) => open(SCENES.find((s) => s.id === id)!), orbit, engine };
