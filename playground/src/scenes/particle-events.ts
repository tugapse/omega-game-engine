// Particles that make others, leave trails and bounce: fireworks, shards that
// tumble down steps on the scene's colliders, rain that splashes on a floor.
import {
  Color, CubePrimitive, DirectionalLight, LitMaterial, ParticleBlending, ParticleFacing, ParticleGround, ParticleKind, ParticleMoment, ParticleShapeType, ParticleSpace,
  ParticleSystemBehaviour, ParticleValues, PostProcessVolume, RigidBodyType, SceneEntity,
} from '../../../src';
import { addBody, Ctx, DemoScene, meshEntity } from '../kit';

const { constant, range, curve } = ParticleValues;

function system(ctx: Ctx, name: string, under: SceneEntity | null, position: [number, number, number], set: (p: ParticleSystemBehaviour) => void): ParticleSystemBehaviour {
  const entity = new SceneEntity(name), p = new ParticleSystemBehaviour(ctx.gl);
  p.seed = 7;
  set(p);
  entity.addBehaviour(p);
  if (under) entity.transform.setParent(under.transform);
  entity.transform.setLocalPosition(...position);
  ctx.scene.addEntity(entity);
  return p;
}

export const particleEventsScene: DemoScene = {
  id: 'particle-events',
  title: 'Particle events',
  subtitle: 'trails, bouncing, particles that make others',
  view: { yaw: 0.2, pitch: 0.16, distance: 22, target: [0, 4, 0] },
  async build(ctx) {
    const { scene, ui, setSky } = ctx;
    setSky(0.05, 0.06, 0.11);
    await ctx.physics();
    const sun = new DirectionalLight('Moon');
    sun.transform.setLocalPosition(8, 12, 10);
    sun.transform.lookAt([0, 0, 0]);
    sun.color = new Color(0.7, 0.8, 1, 1);
    scene.addEntity(sun);
    const cube = new CubePrimitive();
    const solid = (name: string, position: [number, number, number], scale: [number, number, number]) =>
      addBody(meshEntity(ctx, name, cube, { position, scale, color: [0.35, 0.37, 0.42], roughness: 1, specular: 0 }), { type: 'box', halfExtents: [1, 1, 1] }, { type: RigidBodyType.Fixed });
    solid('Ground', [0, -0.5, 0], [16, 0.5, 12]);
    for (let i = 0; i < 4; i++) solid('Step', [-1.5 + i * 0.9, 1.6 - i * 0.4, 1], [0.45, 0.2, 1.5]);
    const look = new PostProcessVolume(), whole = new SceneEntity('Look');
    whole.addBehaviour(look);
    look.setEffect('bloom', { intensity: 0.6 });
    scene.addEntity(whole);

    const rocket = system(ctx, 'Rocket', null, [-8, 0.2, -3], (p) => {
      p.blending = ParticleBlending.Additive;
      p.brightness = 3;
      p.space = ParticleSpace.World;
      p.emission.rate = constant(0.9);
      p.start.life = range(1.1, 1.5);
      p.start.speed = range(8, 10);
      p.start.size = constant(0.2);
      p.start.color = new Color(1, 0.45, 0.2, 1);
      p.start.color2 = new Color(0.3, 0.6, 1, 1);
      p.start.twoColors = true;
      p.shape.angle = 10;
      p.forces.gravity = 0.3;
      Object.assign(p.trails, { enabled: true, life: 0.5, additive: true, brightness: 2 });
      p.subEmitters = [
        { when: ParticleMoment.Death, entity: 'Burst', count: constant(90), speed: 0.2, color: true },
        { when: ParticleMoment.Life, entity: 'Smoke', count: constant(40), speed: 0, color: false },
      ];
    });
    const burst = system(ctx, 'Burst', rocket.parent, [0, 0, 0], (p) => {
      p.blending = ParticleBlending.Additive;
      p.brightness = 3;
      p.space = ParticleSpace.World;
      p.maxParticles = 2000;
      p.start.life = range(0.9, 1.5);
      p.start.speed = range(4, 5);
      p.start.size = constant(0.1);
      p.shape.type = ParticleShapeType.Sphere;
      p.shape.radius = 0.05;
      p.forces.gravity = 0.4;
      p.forces.drag = 1;
      p.colorOverLife.enabled = true;
      Object.assign(p.trails, { enabled: true, life: 0.35, points: 8, additive: true, brightness: 2 });
    });
    system(ctx, 'Smoke', rocket.parent, [0, 0, 0], (p) => {
      p.space = ParticleSpace.World;
      p.start.life = range(1, 2);
      p.start.speed = range(0, 0.2);
      p.start.size = range(0.2, 0.4);
      p.start.color = new Color(0.6, 0.6, 0.65, 0.25);
      p.sizeOverLife = { enabled: true, size: curve([[0, 0.5], [1, 2]]) };
      p.colorOverLife.enabled = true;
    });
    const shards = system(ctx, 'Shards', null, [-2, 4, 1], (p) => {
      p.kind = ParticleKind.Model;
      p.mesh.meshData = new CubePrimitive();
      p.space = ParticleSpace.World;
      (p.shader!.material as LitMaterial).roughness = 0.5;
      p.emission.rate = constant(25);
      p.start.life = constant(5);
      p.start.speed = range(1, 2.5);
      p.start.size = range(0.06, 0.13);
      p.start.color = new Color(1, 0.7, 0.3, 1);
      p.start.color2 = new Color(0.5, 0.8, 1, 1);
      p.start.twoColors = true;
      for (const axis of ['X', 'Y', 'Z'] as const) p.start[`spin${axis}`] = range(-400, 400);
      p.shape.angle = 35;
      p.forces.gravity = 1;
      p.sizeOverLife = { enabled: true, size: curve([[0, 1], [0.8, 1], [1, 0]]) };
      Object.assign(p.collision, { enabled: true, ground: ParticleGround.Colliders, bounce: 0.45, friction: 0.15, radius: 1 });
      Object.assign(p.trails, { enabled: true, life: 0.4 });
    });
    const rain = system(ctx, 'Rain', null, [7, 7, 0], (p) => {
      p.space = ParticleSpace.World;
      p.facing = ParticleFacing.Motion;
      p.stretch = 0.03;
      p.emission.rate = constant(150);
      p.start.life = constant(3);
      p.start.speed = constant(0);
      p.start.size = constant(0.04);
      p.start.color = new Color(0.7, 0.8, 1, 0.7);
      p.shape.type = ParticleShapeType.Box;
      Object.assign(p.shape, { width: 5, height: 0.1, depth: 5 });
      p.forces.gravity = 1;
      Object.assign(p.collision, { enabled: true, height: -7, wear: 1 });
      p.subEmitters = [{ when: ParticleMoment.Bounce, entity: 'Splash', count: constant(4), speed: 0, color: false }];
    });
    system(ctx, 'Splash', rain.parent, [0, 0, 0], (p) => {
      p.space = ParticleSpace.World;
      p.maxParticles = 3000;
      p.start.life = constant(0.35);
      p.start.speed = range(0.8, 1.6);
      p.start.size = constant(0.05);
      p.start.color = new Color(0.7, 0.8, 1, 0.8);
      p.shape.radius = 0.01;
      p.shape.angle = 55;
      p.forces.gravity = 1;
    });

    ui.group('Fireworks');
    ui.slider('Rockets a second', 0.9, 0, 5, 0.1, (v) => (rocket.emission.rate = constant(v)));
    ui.slider('Trail (s)', 0.35, 0.05, 2, 0.05, (v) => (burst.trails.life = v));
    ui.check('Trails outlive', true, (v) => (burst.trails.outlive = v));
    ui.group('Shards');
    ui.slider('Bounce', 0.45, 0, 1, 0.05, (v) => (shards.collision.bounce = v));
    ui.slider('Friction', 0.15, 0, 1, 0.05, (v) => (shards.collision.friction = v));
    ui.group('Rain');
    ui.slider('A second', 150, 0, 600, 10, (v) => (rain.emission.rate = constant(v)));
    Object.assign(window, { particleEvents: { rocket, burst, shards, rain } });
  },
};
