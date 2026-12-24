import type { AnimationTrack } from './tracks/animation-track';

/**
 * Defines the possible methods for interpolating between animation keyframes.
 * @readonly
 * @enum {string}
 */
export type AnimationInterpolation = 'STEP' | 'LINEAR' | 'CUBICSPLINE';

/**
 * Defines the properties that can be animated on a bone.
 * @readonly
 * @enum {string}
 */
export type AnimatedProperty = 'translation' | 'rotation' | 'scale';

/**
 * The keyframes of one property of one bone.
 *
 * `values` holds 3 numbers per key (translation, scale) or 4 (rotation, a
 * quaternion x, y, z, w). CUBICSPLINE keys hold in-tangent, value and
 * out-tangent, as in glTF.
 */
export interface AnimationChannel {
  /** The bone's entity name (bones are matched by name under the Animator). */
  target: string;
  property: AnimatedProperty;
  times: Float32Array;
  values: Float32Array;
  interpolation: AnimationInterpolation;
}

/** Keyframe animation: channels for a skeleton's bones, tracks for any property of the entities. */
export class AnimationClip {
  /**
   * Creates an AnimationClip instance.
   * @param {string} name - The name of the animation clip.
   * @param {AnimationChannel[]} channels - An array of animation channels defining the bone movements.
   * @param {number} [duration=AnimationClip.durationOf(channels)] - The total duration of the clip.
   * @param {AnimationTrack[]} [tracks] - Keys of any property, as a `.anim` file has them.
   * @param {boolean} [loop] - Whether it loops when whoever plays it does not say; undefined leaves it to the Animator.
   */
  constructor(
    public name: string,
    public channels: AnimationChannel[],
    public duration = AnimationClip.durationOf(channels),
    public tracks: AnimationTrack[] = [],
    public loop?: boolean,
  ) {}

  /**
   * Calculates the maximum time across all channels in the provided array.
   * @param {AnimationChannel[]} channels - The array of animation channels.
   * @returns {number} The maximum time found among all channels.
   */
  static durationOf(channels: AnimationChannel[]): number {
    let d = 0;
    for (const c of channels) if (c.times.length) d = Math.max(d, c.times[c.times.length - 1]);
    return d;
  }
}

