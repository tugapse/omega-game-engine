// Physics: a pyramid of boxes, dominoes, a ramp, a spinning paddle (a
// kinematic body), balls that bounce more or less. Click a body to push it;
// click elsewhere to throw a ball from the camera.
import { vec3 } from 'gl-matrix';
import {
  Color, CubePrimitive, DirectionalLight, Light, PhysicsWorld, RigidBodyType, SceneEntity, SpherePrimitive,
} from '../../../src';
import { Ctx, DemoScene, addBody, bodyOf, capsuleData, cylinderData, hsv, meshEntity } from '../kit';

let ctx: Ctx;
let world: PhysicsWorld;
let paddle: SceneEntity;
const thrown: SceneEntity[] = [];
const state = { gravity: 9.81, bounce: 0.4, ballSize: 0.5, throwSpeed: 30, paddleSpeed: 1, paddleOn: true };
let paddleAngle = 0;
const sphere = new SpherePrimitive(1, 24, 16);
const cube = new CubePrimitive();

function box(name: string, pos: [number, number, number], half: [number, number, number], color: Color | [number, number, number], type = RigidBodyType.Dynamic, rotY = 0): SceneEntity {
  const e = meshEntity(ctx, name, cube, { position: pos, scale: half, rotation: [0, rotY, 0], color, roughness: 0.6 });
  // The cube mesh is 2 across, so a scale of `half` makes it half × 2: the collider is a unit half-box scaled with it.
  addBody(e, { type: 'box', halfExtents: [1, 1, 1] }, { type, friction: 0.7, restitution: 0.05 });
  return e;
}

function ball(pos: vec3, radius: number, color: Color): SceneEntity {
  const e = meshEntity(ctx, 'Ball', sphere, { position: [pos[0], pos[1], pos[2]], scale: radius, color, roughness: 0.25, specular: 0.7 });
  addBody(e, { type: 'sphere', radius: 1 }, { restitution: state.bounce, friction: 0.5, density: 2, ccd: true });
  return e;
}

function keepThrown(e: SceneEntity): void {
  thrown.push(e);
  if (thrown.length > 80) ctx.scene.removeEntity(thrown.shift()!);
}

function pyramid(x: number, z: number, rows: number): void {
  const s = 0.5;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < rows - row; i++) {
      const px = x + (i - (rows - row - 1) / 2) * s * 2.02;
      box('Crate', [px, s + row * s * 2.001, z], [s, s, s], hsv(25 + row * 8, 0.55, 0.85));
    }
  }
}

function dominoes(): void {
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 1.3 - 0.3;
    const r = 6 + i * 0.12;
    const x = 2 + Math.cos(a) * r, z = 4 + Math.sin(a) * r;
    box('Domino', [x, 1, z], [0.12, 1, 0.5], hsv(i * 15, 0.6, 0.95), RigidBodyType.Dynamic, -(a * 180) / Math.PI - 90);
  }
}

function rain(): void {
  for (let i = 0; i < 20; i++) {
    const p = vec3.fromValues((Math.random() - 0.5) * 10, 12 + i * 0.8, (Math.random() - 0.5) * 10 - 4);
    const kind = i % 3;
    let e: SceneEntity;
    if (kind === 0) e = ball(p, state.ballSize * (0.6 + Math.random() * 0.8), hsv(Math.random() * 360, 0.7, 1));
    else if (kind === 1) {
      e = meshEntity(ctx, 'Barrel', cylinderData(), { position: [p[0], p[1], p[2]], scale: [0.4, 0.6, 0.4], color: hsv(200 + Math.random() * 40, 0.5, 0.9) });
      addBody(e, { type: 'cylinder', halfHeight: 1, radius: 1 }, { restitution: 0.2 });
    } else {
      e = meshEntity(ctx, 'Pill', capsuleData(), { position: [p[0], p[1], p[2]], scale: 0.3, rotation: [Math.random() * 90, 0, Math.random() * 90], color: hsv(320 + Math.random() * 40, 0.6, 1) });
      addBody(e, { type: 'capsule', halfHeight: 1, radius: 1 }, { restitution: 0.3 });
    }
    keepThrown(e);
  }
}

function layout(): void {
  // The floor and low walls round it.
  box('Floor', [0, -0.5, 0], [20, 0.5, 20], [0.5, 0.52, 0.56], RigidBodyType.Fixed);
  for (const [x, z, hx, hz] of [[0, -20, 20, 0.3], [0, 20, 20, 0.3], [-20, 0, 0.3, 20], [20, 0, 0.3, 20]]) {
    box('Wall', [x, 0.5, z], [hx, 0.5, hz], [0.35, 0.37, 0.42], RigidBodyType.Fixed);
  }
  // A ramp down towards the pyramid.
  const ramp = meshEntity(ctx, 'Ramp', cube, { position: [-12, 2.2, -6], scale: [5, 0.2, 2], rotation: [0, 0, -22], color: [0.3, 0.55, 0.85] });
  addBody(ramp, { type: 'box', halfExtents: [1, 1, 1] }, { type: RigidBodyType.Fixed, friction: 0.3 });
  box('Ramp top', [-16.6, 2.1, -6], [0.6, 2.1, 2], [0.3, 0.45, 0.7], RigidBodyType.Fixed);

  pyramid(-4, -6, 7);
  dominoes();

  // A paddle turned by code: a kinematic body pushes the others but nothing pushes it.
  paddle = meshEntity(ctx, 'Paddle', cube, { position: [8, 0.6, -8], scale: [4, 0.4, 0.25], color: [0.95, 0.75, 0.2], specular: 0.8, roughness: 0.2 });
  addBody(paddle, { type: 'box', halfExtents: [1, 1, 1] }, { type: RigidBodyType.Kinematic });
  meshEntity(ctx, 'Hub', cylinderData(), { position: [8, 0.5, -8], scale: [0.5, 0.5, 0.5], color: [0.2, 0.2, 0.22] });
  for (let i = 0; i < 6; i++) ball(vec3.fromValues(8 + Math.cos(i) * 2.5, 0.5, -8 + Math.sin(i) * 2.5), 0.45, hsv(i * 60, 0.7, 1));
}

function reset(): void {
  for (const e of [...ctx.scene.objects]) if (e.name !== 'Sun' && e.name !== 'Ambient') ctx.scene.removeEntity(e);
  thrown.length = 0;
  paddleAngle = 0;
  layout();
}

export const physicsScene: DemoScene = {
  id: 'fisica',
  title: 'Física',
  subtitle: 'Rapier: pilhas, dominó, rampa, cinemático',
  view: { yaw: 0.5, pitch: 0.55, distance: 38, target: [0, 0, -2] },

  async build(c) {
    ctx = c;
    thrown.length = 0;
    ctx.setSky(0.55, 0.68, 0.82);
    world = await ctx.physics();
    world.gravity = vec3.fromValues(0, -state.gravity, 0);

    const ambient = new Light('Ambient');
    ambient.color = new Color(0.45, 0.5, 0.58, 1);
    ctx.scene.addEntity(ambient);
    const sun = new DirectionalLight('Sun');
    sun.color = new Color(1, 0.95, 0.85, 1.1);
    sun.transform.setLocalRotation(55, -30, 0);
    sun.castShadows = true;
    ctx.scene.addEntity(sun);

    layout();

    const ui = ctx.ui;
    ui.group('Ações');
    ui.buttons([['Chuva de objetos', rain], ['Repor', reset]]);
    ui.group('Mundo');
    ui.slider('Gravidade', state.gravity, -5, 30, 0.1, (v) => { state.gravity = v; world.gravity = vec3.fromValues(0, -v, 0); wakeAll(); });
    ui.slider('Pá (vel.)', state.paddleSpeed, -4, 4, 0.1, (v) => (state.paddleSpeed = v));
    ui.group('Bolas lançadas');
    ui.slider('Ressalto', state.bounce, 0, 1, 0.05, (v) => (state.bounce = v));
    ui.slider('Tamanho', state.ballSize, 0.15, 2, 0.05, (v) => (state.ballSize = v));
    ui.slider('Velocidade', state.throwSpeed, 5, 80, 1, (v) => (state.throwSpeed = v));
    ui.group('Clique');
    const hint = document.createElement('div');
    hint.style.cssText = 'color:var(--muted);font-size:12px;margin-bottom:8px';
    hint.textContent = 'Clica num corpo para o empurrar; no vazio ou no chão para lançar uma bola.';
    document.getElementById('controls')!.appendChild(hint);
  },

  update(dt) {
    paddleAngle += dt * state.paddleSpeed;
    // A kinematic body follows its entity's transform.
    paddle.transform.setLocalRotation(0, (paddleAngle * 180) / Math.PI, 0);
  },

  click(x, y) {
    const { origin, dir } = ctx.rayAt(x, y);
    const hit = world.raycast(origin, dir, 500);
    const body = hit ? bodyOf(hit.entity) : undefined;
    if (hit && body && body.bodyType === RigidBodyType.Dynamic) {
      const push = vec3.scale(vec3.create(), dir, 8 * Math.max(1, body.mass || 1));
      body.wakeUp();
      body.applyImpulse(push, hit.point);
      return;
    }
    const start = vec3.scaleAndAdd(vec3.create(), origin, dir, 2);
    const e = ball(start, state.ballSize, hsv(Math.random() * 360, 0.75, 1));
    keepThrown(e);
    // The body exists after the next step: give it its speed then.
    const off = world.onBeforeStep(() => {
      const b = bodyOf(e);
      if (b?.created) { b.setLinearVelocity(vec3.scale(vec3.create(), dir, state.throwSpeed)); off(); }
    });
  },

  dispose() {
    thrown.length = 0;
  },
};

function wakeAll(): void {
  for (const e of ctx.scene.objects) bodyOf(e)?.wakeUp();
}
