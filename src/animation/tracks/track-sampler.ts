import { quat } from 'gl-matrix';
import { Transform } from '../../core/transform';
import { AnimationTrack, KeyEase, TRANSFORM_COMPONENT, TrackValue } from './animation-track';

const EASES: Record<KeyEase, (t: number) => number> = {
  step: () => 0,
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  easeIn: (t) => t * t * t,
  easeOut: (t) => 1 - (1 - t) ** 3,
};

/** Reads a track's value at a time, and mixes two values. */
export class TrackSampler {
  /** The eases a key can have. */
  static readonly eases = Object.keys(EASES) as KeyEase[];

  /** Index of the last key at or before a time (0 before the first). */
  static keyAt(track: AnimationTrack, time: number): number {
    const { keys } = track;
    let lo = 0, hi = keys.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (keys[mid].time <= time) lo = mid; else hi = mid;
    }
    return lo;
  }

  /** The value at a time, held before the first key and after the last; undefined without keys. */
  static sample(track: AnimationTrack, time: number): TrackValue | undefined {
    const { keys } = track;
    if (!keys.length) return undefined;
    const i = TrackSampler.keyAt(track, time);
    const from = keys[i], to = keys[i + 1];
    if (!to || time <= from.time) return from.value;
    const t = (time - from.time) / (to.time - from.time);
    const part = EASES[from.ease](t);
    return TrackSampler.isShortest(track) ? TrackSampler.turn(from.value, to.value, part) : TrackSampler.mix(from.value, to.value, part);
  }

  /** Part of the way from a value to another. Switches and texts change only at the end. */
  static mix(from: TrackValue, to: TrackValue, part: number): TrackValue {
    if (typeof from === 'number' && typeof to === 'number') return from + (to - from) * part;
    if (Array.isArray(from) && Array.isArray(to) && from.length === to.length) return from.map((v, k) => v + (to[k] - v) * part);
    return part >= 1 ? to : from;
  }

  /** Mixes the values two clips give a track's property: angles go the short way, switches change at once. */
  static blend(track: AnimationTrack, from: TrackValue, to: TrackValue, weight: number): TrackValue {
    if (typeof to === 'boolean' || typeof to === 'string') return to;
    if (TrackSampler.isShortest(track)) return TrackSampler.turn(from, to, weight);
    if (TrackSampler.isRotation(track) && Array.isArray(from) && Array.isArray(to)) {
      // The equivalent angles nearest to where it is going, so the mix ends exactly there.
      const near = TrackSampler.nearestAngles(from, to);
      return TrackSampler.mix(near, to, weight);
    }
    return TrackSampler.mix(from, to, weight);
  }

  /** Whether a track turns an entity (degrees about x, y and z). */
  static isRotation(track: Pick<AnimationTrack, 'component' | 'property'>): boolean {
    return track.component === TRANSFORM_COMPONENT && track.property === 'rotation';
  }

  /** Part of the way from a rotation to another by the shortest turn, in degrees. */
  static turn(from: TrackValue, to: TrackValue, part: number): TrackValue {
    if (!Array.isArray(from) || !Array.isArray(to) || part <= 0) return from;
    if (part >= 1) return to;
    const a = quat.fromEuler(quat.create(), from[0], from[1], from[2]);
    const b = quat.fromEuler(quat.create(), to[0], to[1], to[2]);
    return Array.from(Transform.eulerOf(quat.slerp(a, a, b, part)));
  }

  private static isShortest(track: AnimationTrack): boolean {
    return track.turn === 'shortest' && TrackSampler.isRotation(track);
  }

  /**
   * The same rotation, written with the angles nearest to others: a rotation read back from
   * a quaternion can jump by 180 or 360 degrees although nothing jumped.
   * @param angles Degrees about x, y and z.
   * @param near The angles to stay close to.
   */
  static nearestAngles(angles: readonly number[], near: readonly number[]): number[] {
    const wrap = (a: number, i: number) => a + Math.round((near[i] - a) / 360) * 360;
    const same = angles.map(wrap);
    const other = [angles[0] + 180, 180 - angles[1], angles[2] + 180].map(wrap);
    const far = (a: number[]) => a.reduce((sum, v, i) => sum + Math.abs(v - near[i]), 0);
    return far(other) < far(same) - 1e-3 ? other : same;
  }

  /** Whether two rotations in degrees are the same turn. */
  static sameRotation(a: readonly number[], b: readonly number[]): boolean {
    const qa = quat.fromEuler(quat.create(), a[0], a[1], a[2]);
    const qb = quat.fromEuler(quat.create(), b[0], b[1], b[2]);
    return Math.abs(quat.dot(qa, qb)) > 1 - 1e-7;
  }
}
