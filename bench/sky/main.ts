// The page the sky's benchmark runs in: a scene with nothing but a sky that
// follows the sun. `shots()` draws it at several hours, `cost()` times it and
// `day()` goes through a whole day looking for jumps between frames.
import { Camera, CanvasViewport, DependencyManager, DirectionalLight, Engine, EngineQuality, Scene, SceneEntity, SkyboxRenderer, SkyboxShader, SunBehaviour } from '../../src';
import { madePanorama } from './panorama';

const canvas = document.querySelector('canvas')!;
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' })!;
new DependencyManager().registerDependencies();

interface Look { hour: number; towards?: 'sun' | 'moon' | number; up?: number; clouds?: boolean; stars?: boolean; weather?: number; phase?: number; layers?: number; turn?: number; exposure?: number }

/** What went wrong, for the script to show. */
const errors = new Set<string>();
addEventListener('unhandledrejection', (e) => errors.add(String(e.reason?.stack ?? e.reason)));
const report = console.error;
console.error = (...a) => { errors.add(a.join(' ')); report(...a); };

const SHOTS: Record<string, Look> = {
  '12h': { hour: 12, up: 20 },
  '12h clear': { hour: 12, up: 20, clouds: false },
  '12h storm': { hour: 12, up: 20, weather: 0.9 },
  '17h30': { hour: 17.5, towards: 'sun' },
  '18h20': { hour: 18.33, towards: 'sun', up: 8 },
  '18h50': { hour: 18.83, towards: 'sun', up: 8 },
  '19h05': { hour: 19.08, towards: 'sun', up: 8 },
  '0h moon': { hour: 0, towards: 'moon', up: 40 },
  '0h stars': { hour: 0, towards: 90, up: 40, clouds: false },
};
/** The clouds of an atmosphere, drawn instead of SHOTS with `--clouds`. */
const CLOUD_SHOTS: Record<string, Look> = {
  '10h weather 0.1': { hour: 10, towards: 60, up: 18, weather: 0.1 },
  '10h weather 0.4': { hour: 10, towards: 60, up: 18, weather: 0.4 },
  '10h weather 0.7': { hour: 10, towards: 60, up: 18, weather: 0.7 },
  '12h up': { hour: 12, towards: 0, up: 60 },
  '16h sun': { hour: 16, towards: 'sun', up: 22 },
  '17h45 sun': { hour: 17.75, towards: 'sun', up: 14 },
  '18h05 away': { hour: 18.08, towards: 60, up: 14 },
  '18h20 sun': { hour: 18.33, towards: 'sun', up: 14 },
  '0h moon': { hour: 0, towards: 'moon', up: 35 },
};
/** The sun, the moon and the stars of an atmosphere, with `--night`. */
const NIGHT_SHOTS: Record<string, Look> = {
  '15h sun': { hour: 15, towards: 'sun', up: 32, clouds: false },
  '17h50 sun': { hour: 17.85, towards: 'sun', up: 8, clouds: false },
  '18h15 sun': { hour: 18.1, towards: 'sun', up: 8, clouds: false },
  '0h full': { hour: 0, towards: 'moon', up: 46, clouds: false },
  '19h quarter': { hour: 19, towards: 'moon', up: 40, clouds: false, phase: 0.75 },
  '19h crescent': { hour: 18.8, towards: 'moon', up: 18, clouds: false, phase: 0.6 },
  '10h moon': { hour: 10, towards: 'moon', up: 25, clouds: false, phase: 0.3 },
  '0h stars': { hour: 0, towards: 90, up: 40, clouds: false, phase: 0.5 },
  '3h clouds': { hour: 3, towards: 0, up: 50, weather: 0.15, phase: 0.5 },
};
/** A picture of a sky, with `--panorama` or `--png`. */
const bare = { hour: 12, clouds: false, stars: false };
const PANORAMA_SHOTS: Record<string, Look> = {
  'front, red': { ...bare },
  'right, green': { ...bare, towards: 90 },
  'behind, blue': { ...bare, towards: 180 },
  'left, yellow': { ...bare, towards: 270 },
  'up': { ...bare, up: 88 },
  'down': { ...bare, up: -88 },
  'turned 90': { ...bare, turn: 90 },
  'exposure 0.3': { ...bare, exposure: 0.3 },
  'clouds': { ...bare, clouds: true },
};
const COSTS: Record<string, Look | null> = {
  'no sky': null,
  'day, clear': { hour: 12, clouds: false },
  'day, clouds': { hour: 12 },
  'day, clouds, more layers': { hour: 12, layers: 5 },
  'towards the sun, clouds': { hour: 16, towards: 'sun', up: 22 },
  'night, clear': { hour: 0, towards: 'moon', up: 40, clouds: false },
  'night, clouds': { hour: 0, towards: 'moon', up: 40 },
};

const camera = new Camera();
Object.assign(camera, { fieldOfView: 60, nearPlane: 0.3, farPlane: 2500 });
camera.initialize();
Camera.setMainCamera(camera);
const engine = new Engine(), scene = new Scene(), light = new DirectionalLight('Sun');
const sky = new SkyboxRenderer(gl), sun = new SunBehaviour(), skyEntity = new SceneEntity('Sky');
scene.setGlRenderingContext(gl);
skyEntity.addBehaviour(sky);
light.addBehaviour(sun);
scene.addEntity(light);
scene.addEntity(skyEntity);

function resize(width: number, height: number): void {
  canvas.width = CanvasViewport.rendererWidth = width;
  canvas.height = CanvasViewport.rendererHeight = height;
  gl.viewport(0, 0, width, height);
  camera.aspectRatio = width / height;
  camera.updateProjectionMatrix();
}

function look({ hour, towards = 0, up = 15, clouds = true, stars = true, weather = 0.4, layers = 1, phase = 0, turn = 0, exposure = 1 }: Look): void {
  sky.material!.panoramaRotation.value = turn;
  sky.material!.panoramaExposure.value = exposure;
  sun.dayCycleSettings.timeOfDay.value = hour;
  const shader = sky.shader as SkyboxShader;
  shader.sun.useSun = shader.moon.useMoon = true;
  shader.stars.useStars = stars;
  shader.sun.rays = rays;
  Object.assign(shader.clouds, { useClouds: clouds, wheatherCondition: weather, cloudRepetition: layers, volumetric: volume, cloudTiling: tiling });
  shader.moon.moonPhase = phase;
  sun.update(0);
  const at = light.transform.worldPosition, side = towards === 'moon' ? -1 : 1;
  const yaw = typeof towards === 'number' ? (towards * Math.PI) / 180 : towards === 'moon' && phase ? Math.atan2(shader.moon.moonDirection.x, -shader.moon.moonDirection.z) : Math.atan2(at[0] * side, -at[2] * side), pitch = (up * Math.PI) / 180;
  camera.transform.setLocalPosition(0, 0, 0);
  camera.transform.lookAt([Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]);
}

const frame = (elapsed = 0) => { engine.update(elapsed); engine.render(); };
const pixel = new Uint8Array(4);
const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
/** Lets a program with other parts compile. */
const settle = async () => { for (let i = 0; i < (volume ? 30 : 8); i++) { frame(); finish(); await new Promise((r) => setTimeout(r, 10)); } };

/** Whether the clouds have a volume, with `--volume`. */
let volume = false;
/** How strong the sun's rays are, with `--rays`. */
let rays = 0;
/** The clouds' `cloudTiling`, with `--tiling`. */
let tiling = 0.05;

async function start(atmosphere = false, panorama = '', volumetric = false, sunRays = 0, cloudTiling = 0.05): Promise<void> {
  tiling = cloudTiling;
  volume = volumetric;
  rays = sunRays;
  resize(1920, 1080);
  engine.initialize(canvas);
  engine.loadScene(scene);
  scene.isRunning = true;
  for (let i = 0; i < 100 && !(sky.shader?._shaderProgram && sky.material?.mainTex); i++) await new Promise((r) => setTimeout(r, 50));
  (sky.material as unknown as { atmosphere: boolean }).atmosphere = atmosphere;
  if (panorama) sky.material!.panorama = await madePanorama(panorama === 'hdr');
  look({ hour: 12 });
  frame(50); // the clouds and the stars have moved from where they start
  await settle();
}

async function shots(which = ''): Promise<string> {
  const width = 800, height = 450, sheet = document.createElement('canvas');
  resize(width, height);
  sheet.width = width * 3;
  sheet.height = height * 3;
  const paint = sheet.getContext('2d')!;
  paint.font = '26px sans-serif';
  paint.fillStyle = '#f0f';
  let i = 0;
  for (const [name, at] of Object.entries(which === 'clouds' ? CLOUD_SHOTS : which === 'night' ? NIGHT_SHOTS : which === 'panorama' ? PANORAMA_SHOTS : SHOTS)) {
    look(at);
    await settle();
    frame();
    const x = (i % 3) * width, y = Math.floor(i++ / 3) * height;
    paint.drawImage(canvas, x, y);
    paint.fillText(name, x + 12, y + 32);
  }
  return sheet.toDataURL('image/png');
}

/** The best of some rounds (ms a frame), once its program is ready. */
async function time(frames: number): Promise<number> {
  await settle();
  let best = Infinity;
  for (let round = 0; round < 4; round++) {
    const from = performance.now();
    for (let i = 0; i < frames; i++) frame();
    finish();
    best = Math.min(best, (performance.now() - from) / frames);
  }
  return +best.toFixed(2);
}

async function cost(frames: number): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  resize(1920, 1080);
  for (const [name, at] of Object.entries(COSTS)) {
    skyEntity.active = !!at;
    if (at) look(at);
    out[name] = await time(frames);
  }
  skyEntity.active = true;
  return out;
}

/** The biggest changes of the picture (mean of its pixels, 0 to 255) from one step of the day to the next. */
async function day(step: number): Promise<{ hour: number; change: number }[]> {
  resize(160, 90);
  look({ hour: 0 });
  await settle();
  const size = 160 * 90 * 4, found: { hour: number; change: number }[] = [];
  let last: Uint8Array | null = null;
  for (let hour = 0; hour < 24; hour += step) {
    // The same way all day, towards where the sun sets.
    look({ hour, towards: -80, up: 12 });
    frame();
    const now = new Uint8Array(size);
    gl.readPixels(0, 0, 160, 90, gl.RGBA, gl.UNSIGNED_BYTE, now);
    if (last) {
      let sum = 0;
      for (let i = 0; i < size; i++) sum += Math.abs(now[i] - last[i]);
      found.push({ hour: +hour.toFixed(3), change: +(sum / (size * 0.75)).toFixed(3) });
    }
    last = now;
  }
  return found.sort((a, b) => b.change - a.change).slice(0, 6);
}

Object.assign(window, { bench: { start, shots, cost, day, sky, scene, EngineQuality, error: () => [...errors, ...(gl.getError() ? ['GL error'] : [])].slice(0, 5) } });
