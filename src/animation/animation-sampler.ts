import { AnimatedProperty, AnimationChannel } from './animation-clip';
import { quat } from 'gl-matrix';

/**
 * Global quaternion instances used for temporary calculations within the sampler.
 * @type {quat}
 */
export const qa = quat.create(), qb = quat.create();

/**
 * Implements logic for sampling animation data from an AnimationChannel based on time.
 * It handles linear interpolation, step functions, and cubic spline interpolation for various property types.
 */
export class AnimationSampler {
  /**
   * Determines the number of components for a given animated property.
   * Quaternions ('rotation') use 4 components; all others use 3.
   * @param {AnimatedProperty} property - The property being sampled.
   * @returns {number} The component count (3 or 4).
   */
  static componentCount(property: AnimatedProperty): number {
    return property === 'rotation' ? 4 : 3;
  }

  /**
   * Finds the index of the keyframe in the times array that is at or immediately before the given time `t`.
   * This function supports an optimization hint to achieve O(1) lookup when advancing time sequentially.
   * @param {Float32Array} times - The array of keyframe times.
   * @param {number} t - The current time to sample.
   * @param {number} [hint=0] - The previously found key index for optimization.
   * @returns {number} The index of the keyframe at or immediately preceding time `t`.
   */
  static findKey(times: Float32Array, t: number, hint = 0): number {
    const n = times.length;
    if (n < 2 || t <= times[0]) return 0;
    if (t >= times[n - 1]) return n - 1;
    if (hint >= 0 && hint < n - 1 && times[hint] <= t && t < times[hint + 1]) return hint;
    if (hint + 1 < n - 1 && times[hint + 1] <= t && t < times[hint + 2]) return hint + 1;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= t) lo = mid; else hi = mid;
    }
    return lo;
  }

  /**
   * Samples the value of an animation channel at a specific time `t`.
   * The result is written into the provided output array `out`.
   * @param {AnimationChannel} channel - The animation channel to sample.
   * @param {number} t - The time at which to sample the channel.
   * @param {Float32Array | number[]} out - The array to store the resulting interpolated value.
   * @param {number} [hint=0] - The previously found key index, used for optimization.
   * @returns {number} The index of the keyframe used for interpolation (to be used as the next hint).
   */
  static sample(channel: AnimationChannel, t: number, out: Float32Array | number[], hint = 0): number {
    const { times, values, interpolation } = channel;
    const size = AnimationSampler.componentCount(channel.property);
    const cubic = interpolation === 'CUBICSPLINE';
    const stride = cubic ? size * 3 : size;
    const offset = cubic ? size : 0; // the value sits between the tangents
    const i = AnimationSampler.findKey(times, t, hint);
    const last = times.length - 1;

    if (interpolation === 'STEP' || i >= last || t <= times[0]) {
      for (let k = 0; k < size; k++) out[k] = values[i * stride + offset + k];
      return i;
    }

    const t0 = times[i], t1 = times[i + 1];
    const dt = t1 - t0;
    const s = dt > 0 ? (t - t0) / dt : 0;

    if (cubic) {
      // Hermite spline with the glTF tangents (scaled by the key interval).
      const s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      const a = i * stride, b = (i + 1) * stride;
      for (let k = 0; k < size; k++) {
        const p0 = values[a + size + k], m0 = values[a + 2 * size + k] * dt;
        const p1 = values[b + size + k], m1 = values[b + k] * dt;
        out[k] = h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
      }
      if (size === 4) AnimationSampler.normalize4(out);
      return i;
    }

    const a = i * size, b = (i + 1) * size;
    if (size === 4) {
      quat.set(qa, values[a], values[a + 1], values[a + 2], values[a + 3]);
      quat.set(qb, values[b], values[b + 1], values[b + 2], values[b + 3]);
      // quat.slerp takes the short way round (it flips qb when the dot is negative).
      quat.slerp(qa, qa, qb, s);
      out[0] = qa[0]; out[1] = qa[1]; out[2] = qa[2]; out[3] = qa[3];
    } else {
      for (let k = 0; k < size; k++) out[k] = values[a + k] + (values[b + k] - values[a + k]) * s;
    }
    return i;
  }

  /**
   * Normalizes a 4-component vector (used for quaternions) in place.
   * @param {Float32Array | number[]} v - The vector to normalize in place.
   */
  private static normalize4(v: Float32Array | number[]): void {
    const l = Math.hypot(v[0], v[1], v[2], v[3]) || 1;
    v[0] /= l; v[1] /= l; v[2] /= l; v[3] /= l;
  }
}