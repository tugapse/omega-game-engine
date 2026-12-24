import { quat } from 'gl-matrix';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { AnimationChannel, AnimationClip, AnimationClipFile, AnimationSampler, AnimationTrack, ChannelTracks, TrackSampler } from '../src/animation';
import { Transform } from '../src/core/transform';
import { SceneEntity } from '../src/entities/entity';

const turned = (x: number, y: number, z: number) => quat.fromEuler(quat.create(), x, y, z);
const angle = (a: quat, b: quat) => (2 * Math.acos(Math.min(1, Math.abs(quat.dot(a, b)))) * 180) / Math.PI;

const rotation = (from: number[], to: number[], turn?: 'shortest'): AnimationTrack =>
  ({ path: [], component: 'Transform', property: 'rotation', ...(turn ? { turn } : {}), keys: [{ time: 0, value: from, ease: 'linear' }, { time: 1, value: to, ease: 'linear' }] });

function arm() {
  const root = new SceneEntity('Man'), upper = new SceneEntity('mixamorig:Arm'), lower = new SceneEntity('Hand');
  upper.transform.setParent(root.transform);
  lower.transform.setParent(upper.transform);
  return { root, upper, lower };
}

const channel = (target: string, property: AnimationChannel['property'], times: number[], values: number[][], interpolation: AnimationChannel['interpolation'] = 'LINEAR'): AnimationChannel =>
  ({ target, property, times: new Float32Array(times), values: new Float32Array(values.flat()), interpolation });

describe('angles of a quaternion', () => {
  it('are the same turn everywhere, also straight up and down', () => {
    for (const x of [-170, -30, 0, 45, 90]) for (const y of [-90, -89.9, 0, 60, 90]) for (const z of [-120, 0, 30, 180]) {
      const q = turned(x, y, z), e = Transform.eulerOf(q);
      expect(angle(q, turned(e[0], e[1], e[2]))).toBeLessThan(0.2);
    }
  });
});

describe('shortest turn', () => {
  it('goes straight between two poses whatever their angles', () => {
    // 350 and 10 degrees are 20 apart.
    expect((TrackSampler.sample(rotation([0, 350, 0], [0, 10, 0], 'shortest'), 0.5) as number[])[1]).toBeCloseTo(0, 3);
    expect((TrackSampler.sample(rotation([0, 350, 0], [0, 10, 0]), 0.5) as number[])[1]).toBeCloseTo(180);
    const a = turned(80, 70, 10), b = turned(-60, 100, 150), half = quat.slerp(quat.create(), a, b, 0.5);
    const [x, y, z] = TrackSampler.sample(rotation([80, 70, 10], [-60, 100, 150], 'shortest'), 0.5) as number[];
    expect(angle(half, turned(x, y, z))).toBeLessThan(0.1);
  });

  it('is kept by the file', () => {
    const data = { ...AnimationClipFile.empty('Pose'), tracks: [rotation([0, 0, 0], [0, 9, 0], 'shortest'), rotation([0, 0, 0], [0, 9, 0])] };
    expect(AnimationClipFile.read(AnimationClipFile.write(data)).tracks.map((t) => t.turn)).toEqual(['shortest', undefined]);
  });
});

describe('ChannelTracks', () => {
  it('makes tracks of a model\'s clip with only the keys that matter', () => {
    const { root } = arm();
    const times = Array.from({ length: 31 }, (_, i) => i / 30);
    // Turns evenly, stops half way.
    const turns = channel('mixamorig_Arm', 'rotation', times, times.map((t) => [...turned(0, Math.min(t, 0.5) * 160, 0)]));
    const still = channel('Hand', 'translation', times, times.map(() => [1, 1, 1]));
    const size = channel('Hand', 'scale', times, times.map(() => [1, 1, 1]));
    const gone = channel('Tail', 'rotation', [0], [[0, 0, 0, 1]]);
    const data = ChannelTracks.of(root, new AnimationClip('Wave', [turns, still, size, gone]));
    expect(data).toMatchObject({ name: 'Wave', loop: true });
    expect(data.duration).toBeCloseTo(1);
    expect(data.tracks.map((t) => [t.path, t.property, t.turn, t.keys.map((k) => +k.time.toFixed(2))])).toEqual([
      [['mixamorig:Arm'], 'rotation', 'shortest', [0, 0.5, 1]],
      [['mixamorig:Arm', 'Hand'], 'position', undefined, [0]],
    ]);
  });

  it('stays close to the clip it was made of', () => {
    const { root } = arm();
    const smooth = channel('Hand', 'rotation', [0, 1, 2], [
      [0, 0, 0, 0], [...turned(0, 0, 0)], [0, 0.4, 0, 0], [0, 0.2, 0, 0], [...turned(40, 80, 0)], [0, 0.2, 0, 0], [0, 0, 0, 0], [...turned(0, 0, 90)], [0, 0, 0, 0],
    ], 'CUBICSPLINE');
    const [track] = ChannelTracks.of(root, new AnimationClip('Smooth', [smooth]), 60).tracks;
    expect(track.keys.length).toBeLessThan(80);
    const out = [0, 0, 0, 0];
    for (let t = 0; t <= 2; t += 0.07) {
      AnimationSampler.sample(smooth, t, out);
      const [x, y, z] = TrackSampler.sample(track, t) as number[];
      expect(angle(quat.fromValues(out[0], out[1], out[2], out[3]), turned(x, y, z))).toBeLessThan(0.8);
    }
  });
});
