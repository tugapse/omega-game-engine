/** Physics module against the Rapier 2D backend (runs in Node, no GPU). */
import RAPIER2D from '@dimforge/rapier2d-compat';
import { quat, vec3 } from 'gl-matrix';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  ColliderBehaviour, ColliderShape, PhysicsBackend, PhysicsWorld, PlaneShapes, PlaneValues, Rapier2DBackend,
  RigidBodyBehaviour, RigidBodyType,
} from '../src/physics';
import { SceneEntity } from '../src/entities/entity';

let backend: PhysicsBackend;
let world: PhysicsWorld;

beforeAll(async () => {
  backend = await Rapier2DBackend.load(RAPIER2D);
});

afterEach(() => world?.destroy());

function entity(position: number[], ...behaviours: any[]): SceneEntity {
  const e = new SceneEntity('e');
  e.transform.setLocalPosition(position[0], position[1], position[2]);
  for (const b of behaviours) e.addBehaviour(b);
  return e;
}

const body = (extra: Partial<RigidBodyBehaviour> = {}) => Object.assign(new RigidBodyBehaviour(), { bodyType: RigidBodyType.Dynamic }, extra);
const collider = (shape: ColliderShape, extra: Partial<ColliderBehaviour> = {}) => Object.assign(new ColliderBehaviour(shape), extra);
const ground = () => entity([0, -0.5, 0], collider({ type: 'box', halfExtents: [10, 0.5, 10] }));
const run = (seconds: number) => { for (let t = 0; t < seconds; t += world.fixedTimeStep) world.stepOnce(); };

describe('Rapier2DBackend', () => {
  it('drops a circle onto the ground and keeps its depth', () => {
    world = new PhysicsWorld(backend);
    ground();
    const rb = body();
    const ball = entity([2, 3, -4], rb, collider({ type: 'sphere', radius: 0.5 }));
    run(3);
    expect(ball.transform.worldPosition[1]).toBeCloseTo(0.5, 1);
    expect(ball.transform.worldPosition[0]).toBeCloseTo(2, 2);
    expect(ball.transform.worldPosition[2]).toBeCloseTo(-4, 5);
    expect(vec3.length(rb.getLinearVelocity())).toBeLessThan(0.05);
  });

  it('turns bodies around Z only, and locks that turn when frozen', () => {
    world = new PhysicsWorld(backend);
    const free = body({ gravityScale: 0 });
    const f = entity([0, 0, 0], free, collider({ type: 'box', halfExtents: [0.5, 0.5, 0.5] }));
    world.stepOnce();
    free.setAngularVelocity(vec3.fromValues(0, 0, 1));
    const locked = body({ gravityScale: 0, freezeRotation: [false, false, true] });
    const l = entity([5, 0, 0], locked, collider({ type: 'box', halfExtents: [0.5, 0.5, 0.5] }));
    locked.applyTorqueImpulse(vec3.fromValues(0, 0, 1));
    run(0.5);
    expect(free.getAngularVelocity()[2]).toBeGreaterThan(0.9); // a little angular damping
    expect(Math.abs(free.getAngularVelocity()[0]) + Math.abs(free.getAngularVelocity()[1])).toBe(0);
    expect(l.transform.worldRotation[2]).toBeCloseTo(0, 3); // Euler degrees
    expect(Math.abs(f.transform.worldRotation[2])).toBeGreaterThan(20);
  });

  it('raycasts in the plane and reports a 2D normal', () => {
    world = new PhysicsWorld(backend);
    ground();
    world.stepOnce(); // queries see colliders from the last step
    const hit = world.raycast(vec3.fromValues(1, 5, 3), vec3.fromValues(0, -1, 0), 20);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBeCloseTo(5, 3);
    expect(hit!.point[2]).toBeCloseTo(3, 5);
    expect(hit!.normal[1]).toBeCloseTo(1, 3);
  });

  it('lets a ray pass through the entity it is cast from', () => {
    world = new PhysicsWorld(backend);
    const floor = ground();
    const self = entity([0, 2, 0], collider({ type: 'capsule', halfHeight: 0.1, radius: 0.4 }));
    world.stepOnce();
    const down = vec3.fromValues(0, -1, 0);
    expect(world.raycast(vec3.fromValues(0, 2, 0), down, 5)!.entity).toBe(self);
    const hit = world.raycast(vec3.fromValues(0, 2, 0), down, 5, true, self);
    expect(hit!.entity).toBe(floor);
    expect(hit!.distance).toBeCloseTo(2, 3);
  });
});

describe('PlaneValues and PlaneShapes', () => {
  it('turns a rotation around Z into an angle and back', () => {
    const q = quat.setAxisAngle(quat.create(), [0, 0, 1], 0.7);
    expect(PlaneValues.angle(q)).toBeCloseTo(0.7, 6);
    const back = PlaneValues.rotation(0.7);
    expect(quat.equals(back, q)).toBe(true);
  });

  it('flattens x, y, z points to x, y', () => {
    expect(Array.from(PlaneShapes.flatten([1, 2, 3, 4, 5, 6]))).toEqual([1, 2, 4, 5]);
  });
});
