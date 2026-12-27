/** Particles that bounce, leave trails and make others. */
import { mat4, vec3 } from 'gl-matrix';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeGl } from './fake-gl';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  DependencyManager, PARTICLE_STEP, ParticleDefaults, ParticleGround, ParticleKind, ParticleMoment, ParticleSettings, ParticleSimulation, ParticleSpace, ParticleSubEmitter,
  ParticleSystemBehaviour, ParticleTrails, ParticleValues, PhysicsWorld, RenderLayer, Scene, SceneEntity, TRAIL_PIECES,
} from '../src';

const { constant, range } = ParticleValues;
const quiet = { rate: constant(0), perMetre: 0, bursts: [] };
type Changes = { [K in keyof ParticleSettings]?: Partial<ParticleSettings[K]> | ParticleSettings[K] };
const settings = (set: Changes = {}): ParticleSettings => {
  const s = ParticleDefaults.settings();
  Object.assign(s, { seed: 7, emission: quiet });
  s.forces.gravity = 1;
  s.start.life = constant(20);
  for (const [key, value] of Object.entries(set)) (s as any)[key] = value && typeof value === 'object' && !Array.isArray(value) ? { ...(s as any)[key], ...value } : value;
  return s;
};
const at = (x = 0, y = 0, z = 0) => mat4.fromTranslation(mat4.create(), [x, y, z]);
const dropped = (s: ParticleSettings, place = at(), from = [0, 3, 0], velocity = [0, 0, 0]) => {
  const sim = new ParticleSimulation(s);
  sim.restart(place);
  sim.emit(1, place, { position: from, velocity });
  return sim;
};

describe('collision', () => {
  const floor = { enabled: true, bounce: 0.5, friction: 0 };

  it('bounces on a floor, lower each time, and comes to rest on it', () => {
    const sim = dropped(settings({ collision: floor })), b = sim.buffer, tops: number[] = [];
    let rising = false;
    for (let i = 0; i < 600; i++) {
      sim.skip(PARTICLE_STEP, at());
      expect(b.y[0]).toBeGreaterThan(0.0999);
      if (rising && b.vy[0] <= 0) tops.push(b.y[0]);
      rising = b.vy[0] > 0;
    }
    expect(tops[0]).toBeGreaterThan(0.6);
    expect(tops[0]).toBeLessThan(1);
    expect(tops[1]).toBeLessThan(tops[0] / 2);
    expect(b.y[0]).toBeCloseTo(0.1, 3);
    expect(Math.abs(b.vy[0])).toBeLessThan(0.2);
  });

  it('the floor goes with the entity, level however it is turned, in both spaces', () => {
    const place = mat4.fromRotationTranslationScale(mat4.create(), [0, 0, Math.SQRT1_2, Math.SQRT1_2], [2, 5, 0], [2, 2, 2]);
    for (const space of [ParticleSpace.Local, ParticleSpace.World]) {
      const s = settings({ space, collision: { ...floor, height: -1 } }), sim = dropped(s, place, [2, 7, 0]), p = vec3.create(), v = vec3.create();
      sim.skip(12, place);
      sim.toWorld(0, p, v);
      // In local space everything is as big as the entity.
      expect(p[1]).toBeCloseTo(4 + (space === ParticleSpace.Local ? 0.2 : 0.1), 2);
      expect(p[0]).toBeCloseTo(2, 3);
    }
  });

  it('friction stops it, and a bounce may take some of its life, or all', () => {
    const slide = (friction: number) => { const sim = dropped(settings({ collision: { ...floor, bounce: 0, friction } }), at(), [0, 0.2, 0], [3, 0, 0]); sim.skip(1, at()); return sim.buffer.vx[0]; };
    expect(slide(0)).toBeCloseTo(3, 4);
    expect(slide(0.5)).toBeLessThan(0.01);
    const worn = dropped(settings({ collision: { ...floor, wear: 1 } }));
    worn.skip(0.7, at());
    expect(worn.buffer.count).toBe(1);
    worn.skip(0.2, at());
    expect(worn.buffer.count).toBe(0);
  });

  /** A table: solid at a height of 1, for x below 1. */
  const table = (from: vec3, way: vec3, most: number) => {
    const distance = (1 - from[1]) / way[1];
    return way[1] < 0 && distance >= 0 && distance <= most && from[0] + way[0] * distance < 1 ? { distance, normal: [0, 1, 0] } : null;
  };

  it('bounces on colliders, looks for them now and then, and falls off their edge', () => {
    const s = settings({ collision: { ...floor, ground: ParticleGround.Colliders } }), sim = dropped(s), b = sim.buffer, ray = vi.fn(table);
    sim.ray = ray;
    sim.skip(6, at());
    expect(b.y[0]).toBeCloseTo(1.1, 2);
    expect(ray.mock.calls.length).toBeLessThan(80);
    b.vx[0] = 1;
    sim.skip(2, at());
    expect(b.y[0]).toBeLessThan(0);
  });

  it('casts no more rays in a step than it may, and everyone gets a turn', () => {
    const s = settings({ collision: { ...floor, ground: ParticleGround.Colliders, rays: 10 } }), sim = new ParticleSimulation(s), looked = new Set<number>();
    let most = 0, now = 0;
    sim.ray = (from) => { now++; looked.add(from[0]); return null; };
    sim.restart(at());
    for (let i = 0; i < 50; i++) sim.emit(1, at(), { position: [i, 0, 0], velocity: [0, 1, 0] });
    s.forces.gravity = 0;
    for (let i = 0; i < 6; i++) { now = 0; sim.skip(PARTICLE_STEP, at()); most = Math.max(most, now); }
    expect(most).toBe(10);
    expect(looked.size).toBe(50);
  });
});

describe('trails', () => {
  const trails = { ...ParticleDefaults.settings().trails, enabled: true, life: 0.5, points: 6 };
  const points = (t: ParticleTrails) => Array.from({ length: t.points }, (_, p) => [...t.data.subarray(p * TRAIL_PIECES.floats, (p + 1) * TRAIL_PIECES.floats)]);

  it('go back along the way of the particle, for as long as they last, and get thin', () => {
    const s = settings({ trails, space: ParticleSpace.World }), sim = dropped(s, at(), [0, 0, 0], [2, 0, 0]);
    s.forces.gravity = 0;
    sim.skip(2, at());
    sim.trails.write(sim.buffer, s, 0);
    const p = points(sim.trails), last = p[p.length - 1];
    expect(p.length).toBeGreaterThanOrEqual(6);
    expect(p[0][0]).toBeCloseTo(4, 2);
    expect(last[0]).toBeCloseTo(3, 2);
    expect(p[0][3]).toBeCloseTo(-0.2, 5);
    expect([last[7], last[3], last[11]]).toEqual([1, 0, 0]);
    for (const one of p.slice(1, -1)) expect(one[4]).toBeGreaterThan(0);
  });

  it('stay after their particle and fade, or go with it', () => {
    for (const outlive of [true, false]) {
      const s = settings({ trails: { ...trails, outlive }, start: { life: constant(1) } }), sim = dropped(s);
      sim.skip(1.1, at());
      expect([sim.buffer.count, sim.trails.any]).toEqual([0, outlive]);
      sim.skip(0.6, at());
      expect(sim.trails.any).toBe(false);
    }
  });

  it('never mix: each keeps to its own particle, whoever dies', () => {
    const s = settings({ trails, start: { life: range(0.2, 1.5) }, maxParticles: 40, emission: { ...quiet, rate: constant(60) }, shape: { radius: 0 }, forces: { gravity: 0 } }), sim = new ParticleSimulation(s);
    sim.restart(at());
    for (let i = 0; i < 300; i++) {
      sim.skip(PARTICLE_STEP, at());
      const used = [...sim.buffer.trail.subarray(0, sim.buffer.count)].filter((t) => t >= 0);
      expect(new Set(used).size).toBe(used.length);
    }
    sim.trails.write(sim.buffer, s, 0);
    const p = points(sim.trails);
    for (let i = 1; i < p.length; i++) if (p[i][3] >= 0) expect(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])).toBeLessThan(1);
  });

  it('can be turned on and off while they go', () => {
    const s = settings({}), sim = dropped(s);
    sim.skip(0.2, at());
    s.trails = trails;
    sim.skip(0.2, at());
    expect(sim.trails.any).toBe(true);
    s.trails = { ...trails, enabled: false };
    sim.skip(0.2, at());
    expect(sim.trails.any).toBe(false);
  });
});

describe('the behaviour', () => {
  new DependencyManager().registerDependencies();
  afterEach(() => { PhysicsWorld.main = null; });
  const make = (row: Partial<ParticleSubEmitter> = {}) => {
    const { gl } = fakeGl(), scene = new Scene(), top = new SceneEntity('Rocket'), under = new SceneEntity('Burst');
    const rocket = new ParticleSystemBehaviour(gl), burst = new ParticleSystemBehaviour(gl);
    Object.assign(rocket, { seed: 1, loop: false, duration: 0.1, space: ParticleSpace.World });
    rocket.emission = { ...quiet, bursts: [{ time: 0, count: constant(3), cycles: 1, interval: 0 }] };
    rocket.start.life = constant(1);
    rocket.shape.radius = 0;
    rocket.shape.angle = 0;
    rocket.subEmitters = [{ ...ParticleDefaults.subEmitter('Burst'), ...row }];
    Object.assign(burst, { seed: 2 });
    burst.start.life = constant(0.5);
    burst.start.speed = constant(0);
    burst.shape.radius = 0;
    top.addBehaviour(rocket);
    under.addBehaviour(burst);
    under.transform.setParent(top.transform);
    scene.addEntity(top);
    scene.addEntity(under);
    const go = (seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) for (const s of [rocket, burst]) s.update(PARTICLE_STEP); };
    return { gl, scene, top, under, rocket, burst, go };
  };
  const buffer = (s: ParticleSystemBehaviour) => (s as any)._simulation.buffer;

  it('others are born where one dies, and only when asked', () => {
    const { rocket, burst, go } = make();
    go(0.9);
    expect([rocket.count, burst.count, burst.isSubEmitter, rocket.isSubEmitter]).toEqual([3, 0, true, false]);
    go(0.2);
    expect([rocket.count, burst.count]).toEqual([0, 30]);
    expect(buffer(burst).y[0]).toBeCloseTo(2, 1);
  });

  it('it ends when the others are gone too', () => {
    const { rocket, burst, go } = make(), ended = vi.fn(), never = vi.fn();
    rocket.onFinished.on(ended);
    burst.onFinished.on(never);
    go(1.3);
    expect(ended).not.toHaveBeenCalled();
    go(0.4);
    expect(ended).toHaveBeenCalledOnce();
    expect(never).not.toHaveBeenCalled();
  });

  it('at birth, along the life, and with some of the speed and the colour', () => {
    const born = make({ when: ParticleMoment.Birth, count: constant(2) });
    born.go(0.1);
    expect(born.burst.count).toBe(6);
    const along = make({ when: ParticleMoment.Life, count: constant(120), speed: 0.5, color: true });
    along.rocket.start.color.g = 0.25;
    along.go(0.25);
    expect(along.burst.count).toBeGreaterThan(75);
    expect(along.burst.count).toBeLessThan(100);
    expect(buffer(along.burst).vy[0]).toBeCloseTo(1, 4);
    expect(buffer(along.burst).g[0]).toBeCloseTo(0.25, 5);
  });

  it('on each bounce, on the colliders of the scene but not its sensors', () => {
    const raycast = vi.fn((from: vec3, way: vec3) => (way[1] < 0 ? { distance: from[1] / -way[1], normal: [0, 1, 0] } : null));
    PhysicsWorld.main = { raycast } as any;
    const { rocket, burst, go } = make({ when: ParticleMoment.Bounce, count: constant(4) });
    Object.assign(rocket.collision, { enabled: true, ground: ParticleGround.Colliders });
    rocket.start.speed = constant(1);
    rocket.forces.gravity = 1;
    go(0.3);
    expect(burst.count).toBe(12);
    expect(raycast.mock.calls[0].slice(3)).toEqual([true, null, false]);
  });

  it('a moment sought is the same as one played to, others included', () => {
    const played = make(), sought = make();
    played.go(1.25);
    sought.rocket.seek(1.25);
    expect(sought.burst.count).toBe(played.burst.count);
    const age = (s: ParticleSystemBehaviour) => buffer(s).age[0];
    expect(Math.abs(age(sought.burst) - age(played.burst))).toBeLessThan(0.05);
    sought.rocket.seek(0.5);
    expect(sought.burst.count).toBe(0);
  });

  it('models have their trail drawn after what is solid, images with them', () => {
    const { rocket, go } = make();
    rocket.trails.enabled = true;
    go(0.3);
    expect([rocket.hasOverlay, rocket.isEmpty]).toEqual([false, false]);
    rocket.kind = ParticleKind.Model;
    expect([rocket.hasOverlay, rocket.renderLayer]).toEqual([true, RenderLayer.OPAQUE]);
    go(0.8);
    expect([rocket.count, rocket.isEmpty, rocket.isAlive]).toEqual([0, false, true]);
    expect(rocket.instancing).toBeNull();
    rocket.stop({ clear: true });
    expect(rocket.isEmpty).toBe(true);
  });

  it('saves them, and nothing of where they were', () => {
    const { gl, rocket, go } = make(), again = new ParticleSystemBehaviour(gl), before = JSON.stringify(rocket.toJsonObject());
    Object.assign(rocket.collision, { enabled: true, bounce: 0.9 });
    rocket.trails.enabled = true;
    const saved = JSON.stringify(rocket.toJsonObject());
    go(1.2);
    expect(JSON.stringify(rocket.toJsonObject())).toBe(saved);
    expect(saved).not.toBe(before);
    again.fromJson(JSON.parse(saved));
    expect(again).toMatchObject({ collision: rocket.collision, trails: rocket.trails, subEmitters: rocket.subEmitters });
  });
});
