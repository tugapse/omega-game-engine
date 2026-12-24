import { quat } from 'gl-matrix';
import { Transform } from '../../core/transform';
import type { SceneEntity } from '../../entities/entity';
import { AnimationChannel, AnimationClip } from '../animation-clip';
import { AnimationSampler } from '../animation-sampler';
import { AnimationClipData } from './animation-clip-file';
import { AnimationKey, AnimationTrack, TRANSFORM_COMPONENT } from './animation-track';
import { TrackBinding } from './track-binding';
import { TrackSampler } from './track-sampler';

const PROPERTY = { translation: 'position', rotation: 'rotation', scale: 'scale' } as const;
/** How far a key may be from the line between its neighbours and still be left out: degrees, and parts of the largest value. */
const TOLERANCE = { rotation: 0.4, other: 2e-3 };

/** Turns the clips of model files into tracks, to change them in the editor. */
export class ChannelTracks {
  /**
   * A copy of a model's clip as an animation file's data. Keys that the ones around them already give are left out.
   * @param root The Animator's entity: the clip's bones are looked for by name under it, as it does. Those not found are left out, and so are sizes that stay as they are.
   * @param clip A clip with channels.
   * @param fps Frames a second; smooth channels (CUBICSPLINE) get a key at each.
   */
  static of(root: SceneEntity, clip: AnimationClip, fps = 30): AnimationClipData {
    const paths = ChannelTracks.paths(root);
    const tracks = clip.channels.flatMap((channel): AnimationTrack[] => {
      const path = paths.get(ChannelTracks.alias(channel.target));
      if (!path || !channel.times.length) return [];
      const keys = ChannelTracks.reduce(ChannelTracks.keys(channel, fps), channel.property === 'rotation');
      // Files write a size for every bone, though it is hardly ever animated.
      if (channel.property === 'scale' && keys.length === 1 && ChannelTracks.isAt(root, path, keys[0].value as number[])) return [];
      const turn = channel.property === 'rotation' ? { turn: 'shortest' as const } : {};
      return [{ path, component: TRANSFORM_COMPONENT, property: PROPERTY[channel.property], ...turn, keys }];
    });
    return { name: clip.name, duration: clip.duration || 1, fps, loop: clip.loop ?? true, tracks: [...tracks, ...structuredClone(clip.tracks)] };
  }

  private static isAt(root: SceneEntity, path: string[], scale: number[]): boolean {
    const own = TrackBinding.entityAt(root, path)!.transform.localScale;
    return scale.every((v, i) => Math.abs(v - own[i]) <= TOLERANCE.other);
  }

  /** The way to each entity by its name; the first of the ones with the same name. */
  private static paths(root: SceneEntity): Map<string, string[]> {
    const paths = new Map<string, string[]>();
    const visit = (t: Transform) => {
      const entity = t.parentEntity, name = entity ? ChannelTracks.alias(entity.name) : '';
      if (entity && !paths.has(name)) {
        const path = TrackBinding.pathTo(root, entity);
        // A sibling before it with its name would take its keys.
        if (path && TrackBinding.entityAt(root, path) === entity) paths.set(name, path);
      }
      for (const child of t.children) visit(child);
    };
    visit(root.transform);
    return paths;
  }

  /** FBX writes "mixamorig:Hips", COLLADA "mixamorig_Hips". */
  private static alias(name: string): string {
    return name.replace(/:/g, '_');
  }

  private static keys(channel: AnimationChannel, fps: number): AnimationKey[] {
    const { times, interpolation, property } = channel, last = times[times.length - 1];
    const at = interpolation === 'CUBICSPLINE' ? ChannelTracks.frames(times[0], last, fps) : Array.from(times);
    const value: number[] = [];
    return at.map((time) => {
      AnimationSampler.sample(channel, time, value);
      const parts = property === 'rotation' ? Transform.eulerOf(quat.fromValues(value[0], value[1], value[2], value[3])) : value.slice(0, 3);
      return { time: Math.round(time * 1e5) / 1e5, value: Array.from(parts, (v) => Math.round(v * 1e5) / 1e5), ease: interpolation === 'STEP' ? 'step' : 'linear' };
    });
  }

  private static frames(from: number, to: number, fps: number): number[] {
    const count = Math.max(1, Math.ceil((to - from) * fps - 1e-6));
    return Array.from({ length: count + 1 }, (_, i) => Math.min(from + i / fps, to));
  }

  /** Keeps the keys that matter: between two of them, the straight way passes near all the ones left out. */
  private static reduce(keys: AnimationKey[], rotation: boolean): AnimationKey[] {
    if (keys.length < 2 || keys[0].ease === 'step') return keys;
    const size = Math.max(1e-3, ...keys.flatMap((k) => (k.value as number[]).map(Math.abs)));
    const limit = rotation ? TOLERANCE.rotation : TOLERANCE.other * size;
    const kept = new Set([0, keys.length - 1]);
    const spans: [number, number][] = [[0, keys.length - 1]];
    for (let span = spans.pop(); span; span = spans.pop()) {
      const [a, b] = span;
      let worst = 0, far = limit;
      for (let i = a + 1; i < b; i++) {
        const part = (keys[i].time - keys[a].time) / (keys[b].time - keys[a].time || 1);
        const between = rotation ? TrackSampler.turn(keys[a].value, keys[b].value, part) : TrackSampler.mix(keys[a].value, keys[b].value, part);
        const off = ChannelTracks.distance(between as number[], keys[i].value as number[], rotation);
        if (off > far) [worst, far] = [i, off];
      }
      if (!worst) continue;
      kept.add(worst);
      spans.push([a, worst], [worst, b]);
    }
    const left = keys.filter((_, i) => kept.has(i));
    // Nothing moves: one key says it.
    return left.length === 2 && ChannelTracks.distance(left[0].value as number[], left[1].value as number[], rotation) <= limit ? [left[0]] : left;
  }

  private static distance(a: number[], b: number[], rotation: boolean): number {
    if (!rotation) return Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    const qa = quat.fromEuler(quat.create(), a[0], a[1], a[2]), qb = quat.fromEuler(quat.create(), b[0], b[1], b[2]);
    // From the difference, not the dot product: near zero the arc cosine has no precision.
    const d = quat.multiply(quat.create(), quat.conjugate(quat.create(), qa), qb);
    return (2 * Math.atan2(Math.hypot(d[0], d[1], d[2]), Math.abs(d[3])) * 180) / Math.PI;
  }
}
