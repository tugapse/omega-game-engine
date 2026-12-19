/** Reflection probes: their box, which one a mesh gets, when they photograph, and what is saved. */
import { vec3 } from 'gl-matrix';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { ActiveProbes, Camera, LitMaterial, ProbeSchedule, ProbeUpdate, QualityProfiles, ReflectionProbe, ReflectionQuality, SceneEntity, WaterBehaviour } from '../src';
import { fakeGl } from './fake-gl';

const make = (position: vec3, size: vec3) => {
  const entity = new SceneEntity('Probe'), probe = new ReflectionProbe();
  entity.addBehaviour(probe);
  entity.transform.setLocalPosition(position[0], position[1], position[2]);
  entity.transform.setLocalScale(size[0], size[1], size[2]);
  entity.transform.updateMatrices();
  probe.cube = { texture: {}, dispose: () => {} } as never;
  return probe;
};
/** Frustum planes that let everything, or nothing, through. */
const planes = (open: boolean) => Float32Array.from({ length: 24 }, (_, i) => (i % 4 === 3 ? (open ? 1e9 : -1e9) : 0));

describe('a probe\'s box', () => {
  it('is its entity, turned and all', () => {
    const probe = make([10, 0, 0], [4, 2, 20]);
    expect([probe.contains([11.9, 0.9, 9]), probe.contains([12.1, 0, 0]), probe.contains([10, 1.1, 0])]).toEqual([true, false, false]);
    probe.parent.transform.setLocalRotation(0, 90, 0);
    probe.parent.transform.updateMatrices();
    expect([probe.contains([19, 0, 0]), probe.contains([10, 0, 9])]).toEqual([true, false]);
  });

  it('holds a little around it, and the smallest box counts', () => {
    const hall = make([0, 0, 0], [40, 10, 40]), room = make([5, 0, 0], [6, 4, 6]);
    ActiveProbes.use([hall, room]);
    expect(ActiveProbes.at([5, 0, 0])).toBe(room);
    expect(ActiveProbes.at([8.5, 0, 0])).toBe(room);
    expect(ActiveProbes.at([-10, 0, 0])).toBe(hall);
    expect(ActiveProbes.at([30, 0, 0])).toBeNull();
    hall.cube = null;
    ActiveProbes.use([hall]);
    expect(ActiveProbes.any).toBe(false);
  });
});

describe('the probe of a sheet of water', () => {
  it('is that of the place of the sheet nearest the camera', () => {
    const entity = new SceneEntity('Water'), water = new WaterBehaviour(fakeGl().gl), camera = new Camera();
    entity.addBehaviour(water);
    entity.transform.setLocalPosition(0, 2, 0);
    entity.transform.setLocalScale(1000, 1, 400);
    entity.transform.updateMatrices();
    const from = (x: number, y: number, z: number) => {
      camera.transform.setLocalPosition(x, y, z);
      camera.transform.updateMatrices();
      Camera.setMainCamera(camera);
      return [...(water as any).reflectionPoint()].map((v) => Math.round(v) + 0);
    };
    expect(from(300, 80, -50)).toEqual([300, 2, -50]);
    expect(from(0, 5, 900)).toEqual([0, 2, 200]);
  });
});

describe('when probes photograph', () => {
  let schedule: ProbeSchedule, now: number;
  beforeEach(() => { schedule = new ProbeSchedule(); now = 0; });
  /** Plays frames and tells in which ones a probe was photographed. */
  const play = (probes: ReflectionProbe[], frames: number, open = true) => {
    const taken: ReflectionProbe[] = [], at: number[] = [];
    for (let i = 0; i < frames; i++, now += 16) {
      schedule.frame();
      const probe = schedule.next(probes, [], now, planes(open));
      if (!probe) continue;
      schedule.begin(probe, now);
      taken.push(probe);
      at.push(i);
    }
    return { taken, at };
  };

  it('once, and again when it moves or is asked to', () => {
    const probe = make([0, 0, 0], [5, 5, 5]);
    expect(play([probe], 100).at).toEqual([0]);
    probe.parent.transform.setLocalPosition(1, 0, 0);
    probe.parent.transform.updateMatrices();
    expect(play([probe], 100).at).toEqual([0]);
    probe.capture();
    expect(play([probe], 100).at).toEqual([0]);
  });

  it('every so many frames, only while it is in sight', () => {
    const probe = make([0, 0, 0], [5, 5, 5]);
    probe.updateMode = ProbeUpdate.Frames;
    probe.everyFrames.value = 30;
    expect(play([probe], 100).at).toEqual([0, 30, 60, 90]);
    expect(play([probe], 100, false).at).toEqual([]);
  });

  it('only when asked, by script', () => {
    const probe = make([0, 0, 0], [5, 5, 5]);
    probe.updateMode = ProbeUpdate.Script;
    expect(play([probe], 50).at).toEqual([]);
    probe.capture();
    expect(play([probe], 50).at).toEqual([0]);
  });

  it('in turns, so that one that always renews does not hold the others', () => {
    const busy = make([0, 0, 0], [5, 5, 5]), other = make([9, 0, 0], [5, 5, 5]);
    for (const p of [busy, other]) { p.updateMode = ProbeUpdate.Frames; p.everyFrames.value = 1; }
    const { taken } = play([busy, other], 10);
    expect(taken.filter((p) => p === other)).toHaveLength(5);
  });
});

describe('what is saved', () => {
  it('a probe\'s settings, not its photographs', () => {
    const probe = make([0, 0, 0], [5, 5, 5]);
    probe.updateMode = ProbeUpdate.Frames;
    probe.everyFrames.value = 12;
    probe.ambient.value = 0.5;
    probe.resolution = 256;
    const json = JSON.parse(JSON.stringify(probe.toJsonObject())), read = new ReflectionProbe();
    expect(json.cube).toBeUndefined();
    read.fromJson(json);
    expect([read.updateMode, read.everyFrames.value, read.ambient.value, read.resolution]).toEqual([1, 12, 0.5, 256]);
  });

  it('how much a material reflects: nothing unless it says so', async () => {
    const material = new LitMaterial();
    expect([material.reflection, material.metallic]).toEqual([0, 0]);
    Object.assign(material, { reflection: 0.7, metallic: 1 });
    const read = new LitMaterial();
    await read.fromJson(JSON.parse(JSON.stringify(material.toJsonObject())));
    expect([read.reflection, read.metallic]).toEqual([0.7, 1]);
  });

  it('a quality profile\'s reflections', () => {
    const read = (reflections: number) => QualityProfiles.read({ profiles: [{ name: 'a', overrides: { reflections } }] }).profiles[0].overrides.reflections;
    expect([read(ReflectionQuality.Sky), read(9)]).toEqual([0, undefined]);
  });
});
