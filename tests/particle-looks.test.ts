/** Particle systems: pictures of a sheet, noise, facing, density, several models, and what is asked of a view. */
import { mat4, vec3 } from 'gl-matrix';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeGl } from './fake-gl';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  CubePrimitive, DependencyManager, EngineQuality, FULL_INSTANCES, ParticleBuffer, ParticleDefaults, ParticleEmitter, ParticleFacing, ParticleFramePlay, ParticleInstances,
  ParticleKind, ParticleNoise, ParticleSettings, ParticleShader, ParticleSheet, ParticleSimulation, ParticleSorter, ParticleSorting, ParticleSystemBehaviour, ParticleValues, ParticleVariants,
  QualityProfiles, ResourceManager, SceneEntity, Scene,
} from '../src';

const settings = (set: Partial<ParticleSettings> = {}): ParticleSettings => ({ ...ParticleDefaults.settings(), seed: 7, ...set });
const here = mat4.create();
const started = (s: ParticleSettings) => {
  const sim = new ParticleSimulation(s);
  sim.restart(here);
  return sim;
};
afterEach(() => {
  EngineQuality.resetHost();
  vi.restoreAllMocks();
});

describe('pictures of a sheet', () => {
  const frames = (set = {}) => ({ ...ParticleDefaults.settings().frames, columns: 4, rows: 2, ...set });

  it('go by along the life, and end on the last one', () => {
    const f = frames(), at = (part: number) => ParticleSheet.frame(f, 8, 0, part, 0);
    expect(ParticleSheet.count(f)).toBe(8);
    expect([0, 0.5, 0.9, 1].map(at)).toEqual([0, 4, 7, 7]);
    const twice = frames({ cycles: 2 });
    expect(ParticleSheet.frame(twice, 8, 0, 0.75, 0)).toBe(4);
    expect(ParticleSheet.frame(twice, 8, 0, 1, 0)).toBe(7);
  });

  it('go by so many a second, or are one by chance', () => {
    expect(ParticleSheet.frame(frames({ play: ParticleFramePlay.Rate, rate: 10 }), 8, 1.25, 0, 0)).toBe(4.5);
    const chance = frames({ play: ParticleFramePlay.Chance });
    expect([0, 0.5, 0.999, 1].map((pick) => ParticleSheet.frame(chance, 8, 3, 0.4, pick))).toEqual([0, 4, 7, 7]);
  });
});

describe('noise', () => {
  it('is smooth, within 1, and repeats itself', () => {
    const a = vec3.create(), b = vec3.create();
    for (let i = 0; i < 400; i++) {
      const [x, y, z] = [i * 0.37 - 60, i * 0.11, -i * 0.23];
      ParticleNoise.at(x, y, z, a);
      ParticleNoise.at(x + 0.001, y, z, b);
      expect(Math.max(...a.map(Math.abs))).toBeLessThanOrEqual(1);
      expect(vec3.distance(a, b)).toBeLessThan(0.01);
    }
  });

  it('carries the particles without building up speed, the same with a seed, and stays flat in 2D', () => {
    const noise = { enabled: true, strength: 2, size: 0.5, speed: 1 }, still = ParticleValues.constant(0), plain = settings();
    const make = (flat: boolean) => {
      const sim = started(settings({ noise, start: { ...plain.start, speed: still }, shape: { ...plain.shape, flat } }));
      sim.skip(2, here);
      return sim.buffer;
    };
    const one = make(false), two = make(false), flat = make(true), n = one.count;
    expect([...one.x]).toEqual([...two.x]);
    expect(Math.max(...one.vx.subarray(0, n).map(Math.abs))).toBe(0);
    expect(Math.max(...one.z.subarray(0, n).map(Math.abs))).toBeGreaterThan(0.25);
    expect(Math.max(...flat.z.subarray(0, flat.count).map(Math.abs))).toBe(0);
    expect(Math.max(...one.windX.subarray(0, n).map(Math.abs))).toBeLessThanOrEqual(2);
  });

  it('stops when it is turned off', () => {
    const s = settings({ noise: { enabled: true, strength: 2, size: 1, speed: 1 } }), sim = started(s);
    sim.skip(1, here);
    s.noise.enabled = false;
    sim.skip(0.1, here);
    expect(Math.max(...sim.buffer.windX.map(Math.abs))).toBe(0);
  });
});

describe('density', () => {
  const born = (s: ParticleSettings, density?: number) => {
    EngineQuality.host = { particleDensity: density };
    const emitter = new ParticleEmitter(s, () => 0.5);
    let n = 0;
    for (let i = 0; i < 60; i++) n += emitter.step(1 / 60, 0);
    return n;
  };

  it('makes fewer of all of them, but a burst never loses its last', () => {
    const rate = settings({ emission: { rate: ParticleValues.constant(60), perMetre: 0, bursts: [] } });
    expect([born(rate), born(rate, 0.5), born(rate, 0)]).toEqual([60, 30, 0]);
    const burst = settings({ emission: { rate: ParticleValues.constant(0), perMetre: 0, bursts: [{ time: 0, count: ParticleValues.constant(2), cycles: 1, interval: 0 }] } });
    expect([born(burst), born(burst, 0.1), born(burst, 0)]).toEqual([2, 1, 0]);
  });

  it('is in the quality profiles', () => {
    const { overrides } = QualityProfiles.read({ profiles: [{ name: 'Phone', overrides: { particleDensity: 9, softParticles: false } }] }).profiles[0];
    expect(overrides).toEqual({ particleDensity: 4, softParticles: false });
  });
});

describe('what is written', () => {
  const one = (vx: number, vy: number, vz: number) => {
    const b = new ParticleBuffer(1), i = b.add();
    Object.assign(b, {});
    b.life[i] = b.size[i] = 1;
    [b.vx[i], b.vy[i], b.vz[i]] = [vx, vy, vz];
    return b;
  };
  const look = (set = {}) => ({ images: true, scale: [1, 1, 1] as const, stretch: 0, follows: false, ...set });

  it('images carry how they move', () => {
    const out = new ParticleInstances();
    out.write(one(1, 2, 3), settings(), look(), 0, null);
    expect([...out.data.slice(5, 8)]).toEqual([1, 2, 3]);
  });

  it('models that follow their way have +Z in front', () => {
    const out = new ParticleInstances();
    for (const way of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0, -2, 0], [-1, 2, -3]] as const) {
      out.write(one(...way), settings(), look({ images: false, follows: true }), 0, null);
      const front = vec3.transformQuat(vec3.create(), [0, 0, 1], [...out.data.slice(4, 8)] as [number, number, number, number]);
      const wanted = vec3.normalize(vec3.create(), way);
      front.forEach((v, i) => expect(v).toBeCloseTo(wanted[i], 5));
    }
  });

  it('long images need more room', () => {
    const wide = { center: vec3.create(), radius: 0 }, long = { center: vec3.create(), radius: 0 };
    ParticleInstances.bounds(wide, one(0, 10, 0), settings(), look(), 1);
    ParticleInstances.bounds(long, one(0, 10, 0), settings(), look({ stretch: 0.5 }), 1);
    expect(long.radius).toBeGreaterThanOrEqual(wide.radius + 5);
  });

  it('in 2D the last born is on top, or the first', () => {
    const b = new ParticleBuffer(3);
    [2, 3, 1].forEach((age) => (b.age[b.add()] = age));
    expect([...new ParticleSorter().sortByAge(b, true)]).toEqual([1, 0, 2]);
    expect([...new ParticleSorter().sortByAge(b, false)]).toEqual([2, 0, 1]);
  });
});

describe('several models', () => {
  const mesh = () => new CubePrimitive(), loaded = () => vi.spyOn(ResourceManager.prototype, 'getModel').mockResolvedValue({ meshes: [mesh(), mesh()] } as any);

  it('share the particles by weight, and wait for their files', async () => {
    loaded();
    const { gl } = fakeGl(), ready = vi.fn(), variants = new ParticleVariants(gl, ready), b = new ParticleBuffer(4000);
    for (let i = 0; i < 4000; i++) b.pick[b.add()] = i / 4000;
    variants.sync([{ mesh: 'asset://a.glb#mesh/0', weight: 2 }, { mesh: 'asset://a.glb#mesh/1', weight: 1 }]);
    variants.split(b);
    expect([variants.any, variants.ownCount]).toEqual([false, 4000]);
    await vi.waitFor(() => expect(ready).toHaveBeenCalledTimes(2));
    variants.split(b);
    expect((variants as any)._all.map((v: any) => v.count)).toEqual([2000, 1000]);
    expect(variants.ownCount).toBe(1000);
  });

  it('a row with no mesh, or one that does not load, leaves the system as it was', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {}), variants = new ParticleVariants(fakeGl().gl, () => {});
    variants.sync([{ mesh: '', weight: 1 }, { mesh: 'asset://a.glb', weight: 1 }]);
    await vi.waitFor(() => expect(said).toHaveBeenCalledTimes(1));
    expect(variants.any).toBe(false);
  });
});

describe('the behaviour', () => {
  new DependencyManager().registerDependencies();
  const make = () => {
    const { gl } = fakeGl(), system = new ParticleSystemBehaviour(gl), entity = new SceneEntity('Smoke'), scene = new Scene();
    entity.addBehaviour(system);
    entity.scene = scene;
    return { gl, system };
  };

  it('asks for the picture behind it only when it fades into it', () => {
    const { system } = make();
    expect(system.readsScene).toBe(false);
    system.softness = 0.5;
    expect(system.readsScene).toBe(true);
    EngineQuality.host = { softParticles: false };
    expect([system.readsScene, system.fadeDistance]).toEqual([false, 0]);
    EngineQuality.resetHost();
    system.kind = ParticleKind.Model;
    expect(system.readsScene).toBe(false);
  });

  it('its shader knows it, and is lit when it is', () => {
    const { system } = make(), shader = system.shader as any;
    system.lit = true;
    system.prepareView(new Float32Array(24), vec3.create());
    expect(shader.look).toBe(system);
    expect(system.variant.defines).toContain('PARTICLE_LIT');
  });

  it('draws and counts each model', async () => {
    vi.spyOn(ResourceManager.prototype, 'getModel').mockResolvedValue({ meshes: [new CubePrimitive()] } as any);
    const { system } = make();
    Object.assign(system, { kind: ParticleKind.Model, seed: 3, variants: [{ mesh: 'asset://a.glb#mesh/0', weight: 1 }] });
    system.update(1);
    void system.instancing;
    await new Promise((r) => setTimeout(r));
    const source = system.instancing!;
    expect(source.layout).toBe(FULL_INSTANCES);
    expect(source.others).toHaveLength(1);
    expect(source.count + source.others![0].count).toBe(system.count);
    expect(system.trianglesDrawn).toBe(system.count * 12);
  });

  it('saves its look', () => {
    const { gl, system } = make(), again = new ParticleSystemBehaviour(gl);
    const look = {
      facing: ParticleFacing.Motion, stretch: 0.2, softness: 0.4, lit: true, foggy: false, followsMotion: true, sorting: ParticleSorting.OldestOnTop,
      variants: [{ mesh: 'asset://a.glb#mesh/1', weight: 2 }], frames: { columns: 4, rows: 4, play: ParticleFramePlay.Chance, cycles: 1, rate: 5, blend: true },
      noise: { enabled: true, strength: 3, size: 2, speed: 1 },
    };
    Object.assign(system, look);
    again.fromJson(JSON.parse(JSON.stringify(system.toJsonObject())));
    expect(again).toMatchObject(look);
  });

  it('is drawn with its look after it is read, though reading gives it another shader', () => {
    const { gl, system } = make(), again = new ParticleSystemBehaviour(gl), first = again.shader;
    system.facing = ParticleFacing.Ground;
    again.fromJson(JSON.parse(JSON.stringify(system.toJsonObject())));
    expect(again.shader).not.toBe(first);
    again.prepareView(new Float32Array(24), vec3.create());
    expect((again.shader as ParticleShader).look?.facing).toBe(ParticleFacing.Ground);
  });
});
