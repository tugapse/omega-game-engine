// Particle systems: smoke and fire, a fountain of sparks, and coins and stones that are 3D models.
import {
  Color, CompiledShaderGraph, CubePrimitive, DirectionalLight, GraphMaterial, GraphShader, GraphUnlitShader, LathePrimitive, LitMaterial, LitShader, ParticleBlending, ParticleKind, ParticleShapeType, ParticleSpace, ParticleSystemBehaviour,
  ParticleValues, PostProcessVolume, SceneEntity, SpherePrimitive, UnlitMaterial, UnlitShader,
} from '../../../src';
import { Ctx, DemoScene, meshEntity } from '../kit';

function system(ctx: Ctx, name: string, position: [number, number, number], set: (p: ParticleSystemBehaviour) => void): ParticleSystemBehaviour {
  const entity = new SceneEntity(name), p = new ParticleSystemBehaviour(ctx.gl);
  set(p);
  entity.addBehaviour(p);
  entity.transform.setLocalPosition(...position);
  ctx.scene.addEntity(entity);
  return p;
}

const graph = (mode: 'lit' | 'unlit'): CompiledShaderGraph => ({
  version: 1, mode, declarations: '', properties: [],
  body: '    o.baseColor = mix(vec3(0.1, 0.4, 0.9), vec3(1.0), step(0.5, fract(i.uv.x * 6.0 + i.time)));',
});

/** The coins' look: their own material, or another kind to see it with a colour and a turn each. */
const LOOKS: Record<string, (gl: WebGL2RenderingContext, gold: LitMaterial) => LitShader | UnlitShader | GraphShader | GraphUnlitShader> = {
  Lit: (gl, gold) => new LitShader(gl, gold),
  Unlit: (gl, gold) => {
    const flat = new UnlitMaterial();
    flat.color = gold.color;
    return new UnlitShader(gl, flat);
  },
  'Shader graph': (gl) => new GraphShader(gl, Object.assign(new GraphMaterial(), { graph: graph('lit') })),
  'Unlit graph': (gl) => new GraphUnlitShader(gl, Object.assign(new GraphMaterial(), { graph: graph('unlit') })),
};

let trail: ParticleSystemBehaviour | null = null;

export const particlesScene: DemoScene = {
  id: 'particles',
  title: 'Particles',
  subtitle: 'smoke, fire, sparks, coins, stones',
  view: { yaw: 0.3, pitch: 0.25, distance: 15, target: [0, 2, 0] },
  build(ctx) {
    const { scene, ui, setSky } = ctx;
    setSky(0.16, 0.19, 0.28);
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalPosition(8, 12, 10);
    sun.transform.lookAt([0, 0, 0]);
    sun.color = new Color(1, 0.95, 0.85, 1);
    scene.addEntity(sun);
    const cube = new CubePrimitive();
    meshEntity(ctx, 'Ground', cube, { position: [0, -0.25, 0], scale: [30, 0.5, 30], color: [0.4, 0.42, 0.45], roughness: 1, specular: 0 });
    // Something solid in the smoke and the fire.
    meshEntity(ctx, 'Post', cube, { position: [-5.2, 1, -0.6], scale: [0.4, 2, 0.4], color: [0.6, 0.35, 0.25] });
    const look = new PostProcessVolume(), whole = new SceneEntity('Look');
    whole.addBehaviour(look);
    look.setEffect('bloom', { intensity: 0.6 });
    scene.addEntity(whole);

    const smoke = system(ctx, 'Smoke', [-5, 1.2, 0], (p) => {
      p.prewarm = true;
      p.start.life = ParticleValues.range(3, 5);
      p.start.speed = ParticleValues.range(0.6, 1);
      p.start.size = ParticleValues.range(0.8, 1.4);
      p.start.color = new Color(0.55, 0.55, 0.58, 0.45);
      p.shape.radius = 0.35;
      p.sizeOverLife = { enabled: true, size: ParticleValues.curve([[0, 0.4], [1, 2]]) };
      p.colorOverLife = { enabled: true, gradient: [0, 1, 1, 1, 0, 0.2, 1, 1, 1, 1, 1, 1, 1, 1, 0] };
      p.forces.push.x = 0.15;
    });
    const fire = system(ctx, 'Fire', [-5, 0.1, 0], (p) => {
      p.blending = ParticleBlending.Additive;
      p.prewarm = true;
      p.brightness = 1.5;
      p.emission.rate = ParticleValues.constant(70);
      p.start.life = ParticleValues.range(0.6, 1.2);
      p.start.speed = ParticleValues.range(1, 2);
      p.start.size = ParticleValues.range(0.4, 0.8);
      p.shape.radius = 0.4;
      p.sizeOverLife = { enabled: true, size: ParticleValues.curve([[0, 1], [1, 0.1]]) };
      p.colorOverLife = { enabled: true, gradient: [0, 1, 0.8, 0.35, 0, 0.15, 1, 0.7, 0.25, 0.7, 0.6, 1, 0.3, 0.08, 0.5, 1, 0.5, 0.05, 0, 0] };
    });
    const sparks = system(ctx, 'Sparks', [-1, 0.2, 0], (p) => {
      p.blending = ParticleBlending.Additive;
      p.brightness = 4;
      p.maxParticles = 4000;
      p.emission.rate = ParticleValues.constant(300);
      p.start.life = ParticleValues.range(1, 1.8);
      p.start.speed = ParticleValues.range(5, 8);
      p.start.size = ParticleValues.range(0.05, 0.12);
      p.start.color = new Color(1, 0.7, 0.3, 1);
      p.start.color2 = new Color(1, 0.35, 0.15, 1);
      p.start.twoColors = true;
      p.shape.radius = 0.05;
      p.shape.angle = 18;
      p.forces.gravity = 1;
    });
    const coins = system(ctx, 'Coins', [3, 0.3, 0], (p) => {
      p.kind = ParticleKind.Model;
      p.mesh.meshData = new LathePrimitive([[0, 0.5], [0.5, 0.5], [0.5, -0.5], [0, -0.5]], 24);
      p.scale = { x: 1, y: 0.12, z: 1 };
      const m = p.shader!.material as LitMaterial;
      m.color = new Color(1, 0.76, 0.25, 1);
      m.roughness = 0.35;
      m.metallic = 0.6;
      p.emission.rate = ParticleValues.constant(25);
      p.start.life = ParticleValues.constant(1.7);
      p.start.speed = ParticleValues.range(6, 8);
      p.start.size = ParticleValues.constant(0.35);
      p.start.turnX = ParticleValues.range(0, 360);
      p.start.turnZ = ParticleValues.range(0, 360);
      p.start.spinX = ParticleValues.range(-500, 500);
      p.start.spinY = ParticleValues.range(-300, 300);
      p.shape.angle = 14;
      p.forces.gravity = 1;
    });
    const stones = system(ctx, 'Stones', [6.5, 0.6, 0], (p) => {
      p.kind = ParticleKind.Model;
      p.mesh.meshData = new CubePrimitive();
      p.loop = false;
      p.duration = 0.5;
      p.emission = { rate: ParticleValues.constant(0), perMetre: 0, bursts: [{ time: 0, count: ParticleValues.constant(60), cycles: 1, interval: 0 }] };
      p.start.life = ParticleValues.range(1, 1.8);
      p.start.speed = ParticleValues.range(3, 7);
      p.start.size = ParticleValues.range(0.1, 0.35);
      for (const axis of ['X', 'Y', 'Z'] as const) p.start[`spin${axis}`] = ParticleValues.range(-400, 400);
      p.start.color = new Color(0.5, 0.45, 0.4, 1);
      p.start.color2 = new Color(0.75, 0.7, 0.62, 1);
      p.start.twoColors = true;
      p.shape.type = ParticleShapeType.Hemisphere;
      p.forces.gravity = 1;
      p.sizeOverLife = { enabled: true, size: ParticleValues.curve([[0, 1], [0.7, 1], [1, 0]]) };
    });
    trail = system(ctx, 'Trail', [0, 3, -3], (p) => {
      p.space = ParticleSpace.World;
      p.emission = { rate: ParticleValues.constant(0), perMetre: 12, bursts: [] };
      p.start.speed = ParticleValues.constant(0.1);
      p.start.size = ParticleValues.constant(0.25);
      p.start.life = ParticleValues.constant(1.5);
      p.start.color = new Color(0.4, 0.8, 1, 0.8);
      p.colorOverLife.enabled = p.sizeOverLife.enabled = true;
    });
    meshEntity(ctx, 'Ball', new SpherePrimitive(), { position: [0, 0.5, 3], scale: 0.5, color: [0.8, 0.8, 0.85] });

    ui.group('Smoke');
    ui.slider('A second', 20, 0, 100, 1, (v) => (smoke.emission.rate = ParticleValues.constant(v)));
    ui.slider('Wind', 0.15, -2, 2, 0.05, (v) => (smoke.forces.push.x = v));
    ui.group('Fire');
    ui.slider('Brightness', 1.5, 0, 6, 0.1, (v) => (fire.brightness = v));
    ui.group('Sparks');
    ui.slider('A second', 300, 0, 2000, 10, (v) => (sparks.emission.rate = ParticleValues.constant(v)));
    ui.slider('Gravity', 1, -1, 3, 0.05, (v) => (sparks.forces.gravity = v));
    ui.group('Models');
    ui.slider('Coins a second', 25, 0, 200, 1, (v) => (coins.emission.rate = ParticleValues.constant(v)));
    const gold = coins.shader!.material as LitMaterial;
    ui.select('Coin material', 'Lit', Object.keys(LOOKS).map((k) => [k, k] as [string, string]), (k) => coins.useShader(LOOKS[k](ctx.gl, gold)));
    ui.buttons([['Break stones', () => { stones.restart(); stones.play(); }], ['Ten more', () => stones.emit(10)]]);
  },
  update(_dt, time) {
    trail?.parent.transform.setLocalPosition(Math.cos(time * 1.5) * 5, 3.5 + Math.sin(time * 3) * 0.5, -3 + Math.sin(time * 1.5) * 2);
  },
  dispose() {
    trail = null;
  },
};
