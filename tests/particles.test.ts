/** Particle systems: values, shapes, births, time, what is written for the GPU and what is saved. */
import { mat4, quat, vec3 } from 'gl-matrix';
import { describe, expect, it, vi } from 'vitest';
import { fakeGl } from './fake-gl';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  Color, ColorGradient, DependencyManager, EmissionShape, FULL_INSTANCES, LitShader, ParticleBlending, ParticleBuffer, ParticleDefaults, ParticleEmitter, ParticleInstances,
  ParticleKind, ParticleSettings, ParticleShader, ParticleShapeType, ParticleSimulation, ParticleSorter, ParticleSpace, ParticleSystemBehaviour, ParticleValues,
  RenderLayer, Scene, SceneEntity, SeededRandom, SpherePrimitive,
} from '../src';

const settings = (set: Partial<ParticleSettings> = {}): ParticleSettings => ({ ...ParticleDefaults.settings(), seed: 7, ...set });
const at = (x = 0, y = 0, z = 0) => mat4.fromTranslation(mat4.create(), [x, y, z]);
const run = (sim: ParticleSimulation, seconds: number, fps: number, place = at()) => {
  for (let i = 0; i < Math.round(seconds * fps); i++) sim.advance(1 / fps, place);
};
const started = (s: ParticleSettings, place = at()) => {
  const sim = new ParticleSimulation(s);
  sim.restart(place);
  return sim;
};

describe('values', () => {
  it('are constant, by chance, or along a curve', () => {
    expect(ParticleValues.at(ParticleValues.constant(3), 0.5, 0.9)).toBe(3);
    expect(ParticleValues.at(ParticleValues.range(2, 4), 0, 0.25)).toBe(2.5);
    const hill = ParticleValues.curve([[0, 0], [0.5, 1], [1, 0]], 10);
    expect([0, 0.25, 0.5, 0.75, 1].map((t) => ParticleValues.at(hill, t, 0))).toEqual([0, 5, 10, 5, 0]);
    expect(ParticleValues.reach(ParticleValues.range(-6, 4))).toBe(6);
  });

  it('gradients become a table of colours', () => {
    const table = ColorGradient.table([0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), last = (ColorGradient.STEPS - 1) * 4;
    expect([...table.slice(0, 4)]).toEqual([1, 0, 0, 1]);
    expect([...table.slice(last, last + 4)]).toEqual([0, 0, 1, 0]);
    expect([...ColorGradient.table([])].every((v) => v === 1)).toBe(true);
  });
});

describe('shapes', () => {
  const sample = (type: ParticleShapeType, set = {}) => {
    const shape = { ...ParticleDefaults.settings().shape, type, radius: 2, width: 2, height: 4, depth: 6, ...set }, random = SeededRandom.create(3);
    return Array.from({ length: 300 }, () => {
      const p = vec3.create(), d = vec3.create();
      EmissionShape.sample(shape, random, p, d);
      return { p, d };
    });
  };

  it('stay inside, and every direction is a metre long', () => {
    for (const type of [0, 1, 2, 3, 4, 5, 6]) for (const flat of [false, true]) for (const { p, d } of sample(type, { flat, randomness: 0.3 })) {
      expect(vec3.length(d)).toBeCloseTo(1, 4);
      if (type !== ParticleShapeType.Box) expect(vec3.length(p)).toBeLessThanOrEqual(2.0001);
      if (flat) expect([p[2], d[2]].map(Math.abs)).toEqual([0, 0]);
    }
  });

  it('surface keeps to the outside', () => {
    for (const { p } of sample(ParticleShapeType.Sphere, { surface: true })) expect(vec3.length(p)).toBeCloseTo(2, 4);
    for (const { p } of sample(ParticleShapeType.Box, { surface: true }))
      expect(Math.min(1 - Math.abs(p[0]), 2 - Math.abs(p[1]), 3 - Math.abs(p[2]))).toBeCloseTo(0, 4);
  });

  it('a cone opens no more than its angle, and half balls stay up', () => {
    for (const { d } of sample(ParticleShapeType.Cone, { angle: 30 })) expect(d[1]).toBeGreaterThanOrEqual(Math.cos(Math.PI / 6) - 1e-5);
    for (const { p } of sample(ParticleShapeType.Hemisphere)) expect(p[1]).toBeGreaterThanOrEqual(0);
  });
});

describe('births', () => {
  const born = (s: ParticleSettings, seconds: number, moved = 0) => {
    const emitter = new ParticleEmitter(s, () => 0.5);
    let n = 0;
    for (let i = 0; i < Math.round(seconds * 60); i++) n += emitter.step(1 / 60, moved);
    return { n, emitter };
  };
  const emission = (set = {}) => ({ rate: ParticleValues.constant(0), perMetre: 0, bursts: [], ...set });

  it('by time and by distance', () => {
    expect(born(settings({ emission: emission({ rate: ParticleValues.constant(30) }) }), 4).n).toBe(120);
    expect(born(settings({ emission: emission({ perMetre: 2 }) }), 1, 0.1).n).toBe(12);
  });

  it('bursts come once each a round, one at 0 too', () => {
    const bursts = [{ time: 0, count: ParticleValues.constant(5), cycles: 1, interval: 0 }, { time: 0.5, count: ParticleValues.constant(3), cycles: 2, interval: 0.1 }];
    expect(born(settings({ duration: 1, emission: emission({ bursts }) }), 0.9).n).toBe(11);
    expect(born(settings({ duration: 1, emission: emission({ bursts }) }), 2.9).n).toBe(33);
    const once = born(settings({ duration: 1, loop: false, emission: emission({ bursts }) }), 5);
    expect([once.n, once.emitter.done]).toEqual([11, true]);
  });

  it('wait for the delay', () => {
    expect(born(settings({ delay: 1, emission: emission({ rate: ParticleValues.constant(60) }) }), 1).n).toBe(0);
  });
});

describe('the simulation', () => {
  it('gives the same particles at 30 and at 144 frames a second', () => {
    const s = settings({ forces: { gravity: 1, push: { x: 1, y: 0, z: 0 }, drag: 0.5 } }), slow = started(s), fast = started(s);
    run(slow, 4, 30);
    run(fast, 4, 144);
    expect(slow.buffer.count).toBeGreaterThan(40);
    expect(fast.buffer.count).toBe(slow.buffer.count);
    for (const field of ['x', 'y', 'z', 'age'] as const) expect([...fast.buffer[field]]).toEqual([...slow.buffer[field]]);
  });

  it('lives and dies: as many as the rate times the life', () => {
    const sim = started(settings());
    run(sim, 10, 60);
    expect(Math.abs(sim.buffer.count - 60)).toBeLessThanOrEqual(1);
    sim.stop();
    run(sim, 3.1, 60);
    expect(sim.buffer.count).toBe(0);
  });

  it('starts full when prewarmed, and never has more than its most', () => {
    expect(started(settings({ prewarm: true })).buffer.count).toBeGreaterThan(50);
    const few = started(settings({ maxParticles: 10 }));
    run(few, 5, 60);
    expect(few.buffer.count).toBe(10);
  });

  it('falls as things do', () => {
    const s = settings({ forces: { gravity: 1, push: { x: 0, y: 0, z: 0 }, drag: 0 } }), sim = started(s);
    sim.stop();
    sim.emit(1, at(), { position: [0, 0, 0], velocity: [0, 0, 0] });
    run(sim, 1, 60);
    expect(sim.buffer.y[0]).toBeCloseTo(-4.9, 0);
    expect(sim.buffer.vy[0]).toBeCloseTo(-9.81, 2);
  });

  it('stays behind in the world, and goes along in local space', () => {
    const born = (space: ParticleSpace) => {
      const sim = started(settings({ space }), at());
      sim.stop();
      sim.emit(1, at(5), { position: [6, 0, 0], velocity: [0, 0, 0] });
      return sim.buffer.x[0];
    };
    expect([born(ParticleSpace.World), born(ParticleSpace.Local)]).toEqual([6, 1]);
  });

  it('spreads the births along the way of a fast entity', () => {
    const s = settings({ space: ParticleSpace.World, emission: { rate: ParticleValues.constant(0), perMetre: 1, bursts: [] } });
    s.start.speed = ParticleValues.constant(0);
    s.shape.radius = 0;
    const sim = started(s);
    sim.advance(1 / 60, at());
    sim.advance(1 / 60, at(10));
    const xs = [...sim.buffer.x.slice(0, sim.buffer.count)].sort((a, b) => a - b);
    expect(xs).toHaveLength(10);
    xs.forEach((x, i) => expect(x).toBeCloseTo(i + 0.5, 3));
  });
});

describe('writing them', () => {
  const buffer = (...xs: number[]) => {
    const b = new ParticleBuffer(8);
    for (const x of xs) {
      const i = b.add();
      b.x[i] = x;
      b.life[i] = 2;
      b.size[i] = 1;
      b.r[i] = b.g[i] = b.b[i] = b.a[i] = 1;
    }
    return b;
  };

  it('the last takes the place of one that dies', () => {
    const b = buffer(1, 2, 3);
    b.remove(0);
    expect([b.count, ...b.x.slice(0, 2)]).toEqual([2, 3, 2]);
  });

  it('goes from the furthest to the nearest', () => {
    const b = buffer(3, 9, -4, 1);
    expect([...new ParticleSorter().sort(b, 0, 0, 0).slice(0, 4)]).toEqual([1, 2, 0, 3]);
  });

  it('writes the turn as a quaternion, the size and the colour along the life', () => {
    const b = buffer(1), out = new ParticleInstances(), s = settings();
    s.sizeOverLife.enabled = s.colorOverLife.enabled = true;
    b.age[0] = 1;
    b.turnX[0] = 0.4;
    b.turnY[0] = 1.1;
    b.turnZ[0] = -0.7;
    out.write(b, s, { images: false, scale: [1, 2, 3], stretch: 0, follows: false }, 0, null);
    const q = quat.create();
    quat.rotateZ(q, q, -0.7);
    quat.rotateY(q, q, 1.1);
    quat.rotateX(q, q, 0.4);
    for (let i = 0; i < 4; i++) expect(out.data[4 + i]).toBeCloseTo(q[i], 5);
    expect([...out.data.slice(8, 12)]).toEqual([0.5, 1, 1.5, 0.5]);
    expect(out.data[15]).toBeCloseTo(0.5, 1);
    expect(FULL_INSTANCES.floats).toBe(16);
  });

  it('the bounds hold every particle', () => {
    const sphere = { center: vec3.create(), radius: 0 };
    ParticleInstances.bounds(sphere, buffer(-3, 5), settings(), { images: true, scale: [1, 1, 1], stretch: 0, follows: false }, 0.7);
    expect(sphere.center[0]).toBe(1);
    expect(sphere.radius).toBeGreaterThanOrEqual(4.7);
  });
});

describe('the behaviour', () => {
  new DependencyManager().registerDependencies();
  const make = () => {
    const { gl } = fakeGl(), system = new ParticleSystemBehaviour(gl), entity = new SceneEntity('Smoke'), scene = new Scene();
    entity.addBehaviour(system);
    scene.objects.push(entity);
    entity.scene = scene;
    system.seed = 5;
    return { gl, system, entity, scene };
  };

  it('plays with the game, pauses, and clears', () => {
    const { system } = make();
    for (let i = 0; i < 60; i++) system.update(1 / 60);
    expect(system.count).toBeGreaterThan(15);
    system.pause();
    const { count } = system;
    system.update(1);
    expect(system.count).toBe(count);
    system.stop({ clear: true });
    expect([system.count, system.isAlive]).toEqual([0, false]);
    system.play();
    system.update(0.2);
    expect(system.count).toBeGreaterThan(0);
  });

  it('tells when it ends, once, and takes its entity away if asked', () => {
    const { system, scene } = make(), ended = vi.fn();
    Object.assign(system, { loop: false, duration: 0.5, destroyWhenFinished: true });
    system.start.life = ParticleValues.constant(0.5);
    system.onFinished.on(ended);
    for (let i = 0; i < 120; i++) system.update(1 / 60);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(scene.objects).toHaveLength(0);
  });

  it('emits on demand without having played', () => {
    const { system } = make();
    system.playOnStart = false;
    expect(system.emit(12, { color: new Color(1, 0, 0, 1) })).toBe(12);
    for (let i = 0; i < 30; i++) system.update(1 / 60);
    expect(system.count).toBe(12);
  });

  it('shows the same moment each time', () => {
    const { system } = make(), moment = () => {
      system.seek(2);
      return [...(system as any)._simulation.buffer.y];
    };
    expect(moment()).toEqual(moment());
  });

  it('is previewed in the editor without playing, at another speed, and leaves nothing behind', () => {
    const { system } = make(), before = JSON.stringify(system.toJsonObject());
    expect(system.updatesInEditor).toBe(false);
    system.previewing = true;
    system.previewSpeed = 0.5;
    for (let i = 0; i < 60; i++) system.update(1 / 60);
    expect(system.updatesInEditor).toBe(true);
    expect(system.playTime).toBeCloseTo(0.5, 1);
    expect(JSON.stringify(system.toJsonObject())).toBe(before);
    system.previewing = false;
    expect([system.count, system.isPlaying]).toEqual([0, false]);
  });

  it('draws another mesh of its own', () => {
    const { system } = make(), ball = new SpherePrimitive();
    system.kind = ParticleKind.Model;
    system.meshUri = 'asset://a#mesh/0';
    system.useMeshData(ball);
    expect([system.meshUri, system.mesh.meshData]).toEqual(['', ball]);
  });

  it('is an image or a model, each with its own look', () => {
    const { system } = make();
    expect([system.shader, system.renderLayer, system.castShadows]).toEqual([expect.any(ParticleShader), RenderLayer.TRANSPARENT, false]);
    system.kind = ParticleKind.Model;
    expect([system.shader, system.renderLayer, system.castShadows]).toEqual([expect.any(LitShader), RenderLayer.OPAQUE, true]);
  });

  it('saves what it is, and nothing of where it was', () => {
    const { gl, system } = make();
    system.kind = ParticleKind.Model;
    system.blending = ParticleBlending.Additive;
    system.start.color = new Color(1, 0.5, 0, 1);
    system.start.life = ParticleValues.range(1, 2);
    system.emission.bursts.push({ time: 1, count: ParticleValues.constant(9), cycles: 1, interval: 0 });
    system.shape.type = ParticleShapeType.Sphere;
    system.update(1);
    // Without what is another in each object, and the mesh, which comes back as plain data.
    const plain = (p: ParticleSystemBehaviour) => JSON.parse(JSON.stringify(p.toJsonObject(), (key, v) => (key === 'uuid' || key === 'mesh' ? undefined : v)));
    const json = JSON.parse(JSON.stringify(system.toJsonObject())), again = new ParticleSystemBehaviour(gl);
    again.fromJson(json);
    expect(plain(again)).toEqual(plain(system));
    expect([again.kind, again.blending, again.start.color.g, again.start.life.min, again.shape.type]).toEqual([1, 1, 0.5, 1, ParticleShapeType.Sphere]);
    expect(Object.keys(json).filter((k) => k.startsWith('_') || k === 'onFinished')).toEqual([]);
  });
});
