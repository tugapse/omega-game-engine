// The ways particles can look: curling smoke that is lit and has no hard edge
// where it meets the ground, pictures of a sheet, sparks as long as they are
// fast, rings on the ground, upright flames, and models of several meshes.
import {
  Color, CubePrimitive, DirectionalLight, LathePrimitive, LitMaterial, ModelData, ParticleBlending, ParticleFacing, ParticleFramePlay, ParticleKind, ParticleShapeType,
  ParticleSystemBehaviour, ParticleValues, PointLight, Resources, SceneEntity, SpherePrimitive,
} from '../../../src';
import { Ctx, DemoScene, meshEntity } from '../kit';

const { constant, range, curve } = ParticleValues;

function system(ctx: Ctx, name: string, position: [number, number, number], set: (p: ParticleSystemBehaviour) => void): ParticleSystemBehaviour {
  const entity = new SceneEntity(name), p = new ParticleSystemBehaviour(ctx.gl);
  p.prewarm = true;
  p.seed = 7;
  set(p);
  entity.addBehaviour(p);
  entity.transform.setLocalPosition(...position);
  ctx.scene.addEntity(entity);
  return p;
}

/** A sheet of 4 x 2 numbered pictures, 1 to 8. */
function numbers(): string {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = 512;
  canvas.height = 256;
  c.font = 'bold 90px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * 128 + 64, y = Math.floor(i / 4) * 128 + 64;
    c.fillStyle = `hsl(${i * 45} 80% 60%)`;
    c.beginPath();
    c.arc(x, y, 58, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#111';
    c.fillText(String(i + 1), x, y + 6);
  }
  return canvas.toDataURL();
}

/** A ring, and a flame with its point up: they show which way an image is turned. */
function drawn(draw: (c: CanvasRenderingContext2D) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  draw(canvas.getContext('2d')!);
  return canvas.toDataURL();
}
const ring = () => drawn((c) => { c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 54, 0, Math.PI * 2); c.stroke(); });
const flame = () => drawn((c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(64, 4); c.quadraticCurveTo(120, 90, 64, 124); c.quadraticCurveTo(8, 90, 64, 4); c.fill(); });

/** The demo has no model files: these meshes stand for those of one. */
const SHAPES = 'demo://shapes';
function shapes(gl: WebGL2RenderingContext): void {
  const resources = Resources.for(gl), load = resources.getModel.bind(resources);
  const model = { meshes: [new SpherePrimitive(), new LathePrimitive([[0, 0.5], [0.5, -0.5], [0, -0.5]], 12)] } as unknown as ModelData;
  resources.getModel = (uri) => (uri.startsWith(SHAPES) ? Promise.resolve(model) : load(uri));
}

export const particleLooksScene: DemoScene = {
  id: 'particle-looks',
  title: 'Particle looks',
  subtitle: 'curling, lit, soft, sheets, facing, meshes',
  view: { yaw: 0.25, pitch: 0.3, distance: 17, target: [0, 1.5, 0] },
  build(ctx) {
    const { scene, ui, setSky } = ctx;
    setSky(0.3, 0.36, 0.46);
    shapes(ctx.gl);
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalPosition(8, 12, 6);
    sun.transform.lookAt([0, 0, 0]);
    scene.addEntity(sun);
    const lamp = new PointLight('Lamp');
    lamp.transform.setLocalPosition(-8.5, 0.8, 1);
    lamp.color = new Color(1, 0.3, 0.1, 1.5);
    scene.addEntity(lamp);
    const cube = new CubePrimitive();
    meshEntity(ctx, 'Ground', cube, { position: [0, -0.5, 0], scale: [20, 0.5, 20], color: [0.4, 0.42, 0.45], roughness: 1, specular: 0 });
    meshEntity(ctx, 'Block', cube, { position: [-6, 0.6, -0.6], scale: 0.6, color: [0.6, 0.35, 0.25] });

    const smoke = system(ctx, 'Smoke', [-6.5, 0.1, 0.6], (p) => {
      p.lit = true;
      p.softness = 0.8;
      p.noise = { enabled: true, strength: 1.2, size: 1.5, speed: 0.4 };
      p.start.life = range(3, 5);
      p.start.speed = range(0.6, 1);
      p.start.size = range(0.8, 1.4);
      p.start.color = new Color(0.75, 0.75, 0.78, 0.5);
      p.shape.radius = 0.5;
      p.sizeOverLife = { enabled: true, size: curve([[0, 0.5], [1, 2]]) };
      p.colorOverLife = { enabled: true, gradient: [0, 1, 1, 1, 0, 0.15, 1, 1, 1, 1, 1, 1, 1, 1, 0] };
    });
    const sheet = system(ctx, 'Sheet', [-2.6, 0.6, 0], (p) => {
      p.textureUri = numbers();
      p.emission.rate = constant(3);
      p.start.life = constant(4);
      p.start.speed = constant(1);
      p.start.size = constant(0.8);
      p.shape.angle = 25;
      p.frames = { columns: 4, rows: 2, play: ParticleFramePlay.Life, cycles: 1, rate: 4, blend: false };
    });
    const sparks = system(ctx, 'Sparks', [0.6, 0.2, 0], (p) => {
      p.blending = ParticleBlending.Additive;
      p.facing = ParticleFacing.Motion;
      p.brightness = 3;
      p.emission.rate = constant(120);
      p.start.life = range(0.8, 1.4);
      p.start.speed = range(4, 7);
      p.start.size = range(0.04, 0.08);
      p.start.color = new Color(1, 0.6, 0.25, 1);
      p.shape.radius = 0.05;
      p.shape.angle = 25;
      p.forces.gravity = 1;
    });
    system(ctx, 'Rings', [3.4, 0.03, 1.5], (p) => {
      p.textureUri = ring();
      p.facing = ParticleFacing.Ground;
      p.emission.rate = constant(1.2);
      p.start.life = constant(2);
      p.start.speed = constant(0);
      p.start.size = constant(2.5);
      p.shape.radius = 0.01;
      p.sizeOverLife = { enabled: true, size: curve([[0, 0.1], [1, 1]]) };
      p.colorOverLife.enabled = true;
    });
    system(ctx, 'Flames', [3.4, 0.6, -1.5], (p) => {
      p.textureUri = flame();
      p.facing = ParticleFacing.Upright;
      p.emission.rate = constant(6);
      p.start.life = constant(1.2);
      p.start.speed = constant(0.4);
      p.start.size = range(0.7, 1.1);
      p.start.color = new Color(1, 0.6, 0.2, 0.8);
      p.shape.type = ParticleShapeType.Box;
      Object.assign(p.shape, { width: 2.5, height: 0.1, depth: 0.5 });
      p.sizeOverLife.enabled = true;
    });
    const stones = system(ctx, 'Shapes', [6.8, 0.4, 0], (p) => {
      p.kind = ParticleKind.Model;
      p.mesh.meshData = new CubePrimitive();
      p.variants = [{ mesh: `${SHAPES}#mesh/0`, weight: 1 }, { mesh: `${SHAPES}#mesh/1`, weight: 1 }];
      p.followsMotion = true;
      (p.shader!.material as LitMaterial).roughness = 0.6;
      p.emission.rate = constant(14);
      p.start.life = constant(1.7);
      p.start.speed = range(6, 8);
      p.start.size = range(0.15, 0.25);
      p.start.color = new Color(1, 0.75, 0.3, 1);
      p.start.color2 = new Color(0.4, 0.7, 1, 1);
      p.start.twoColors = true;
      p.shape.angle = 16;
      p.forces.gravity = 1;
    });

    ui.group('Smoke');
    ui.check('Lit', true, (v) => (smoke.lit = v));
    ui.slider('Softness', 0.8, 0, 3, 0.05, (v) => (smoke.softness = v));
    ui.slider('Turning wind', 1.2, 0, 5, 0.1, (v) => (smoke.noise.strength = v));
    ui.group('Sheet');
    ui.select('Pictures', '0', [['0', 'Along the life'], ['1', 'So many a second'], ['2', 'One by chance']], (v) => (sheet.frames.play = Number(v)));
    ui.check('Blend', false, (v) => (sheet.frames.blend = v));
    ui.group('Sparks');
    ui.slider('Stretch', 0.05, 0, 0.3, 0.01, (v) => (sparks.stretch = v));
    ui.group('Shapes');
    ui.check('Follow their way', true, (v) => (stones.followsMotion = v));
    ui.group('Scene');
    ui.check('Fog', false, (v) => {
      Object.assign(scene.sceneFog, { enabled: v, density: 0.05, colorFromSky: false, color: new Color(0.6, 0.65, 0.75, 1) });
    });
  },
};
