import type { SceneEntity } from '../../entities/entity';
import { AnimationTrack, TrackValue } from './animation-track';
import { TrackBinding } from './track-binding';
import { TrackSampler } from './track-sampler';

/** A clip's tracks bound to the entities they animate. */
export class TrackPlayer {
  private readonly bound: { track: AnimationTrack; binding: TrackBinding; key: string }[] = [];

  /**
   * @param root The Animator's entity.
   * @param tracks Those of what is not there are left out.
   */
  constructor(root: SceneEntity, tracks: readonly AnimationTrack[]) {
    for (const track of tracks) {
      const binding = track.keys.length ? TrackBinding.resolve(root, track) : null;
      if (binding) this.bound.push({ track, binding, key: TrackPlayer.keyOf(track) });
    }
  }

  /** What tells a track from another: the property it animates. */
  static keyOf(track: Pick<AnimationTrack, 'path' | 'component' | 'property'>): string {
    return JSON.stringify([track.path, track.component, track.property]);
  }

  /** The values at a time, by track key. */
  valuesAt(time: number): Map<string, TrackValue> {
    return new Map(this.bound.map((b) => [b.key, TrackSampler.sample(b.track, time)!]));
  }

  /**
   * Puts the values at a time on the entities.
   * @param from Values of the clip it comes from, by track key.
   * @param weight How much this clip counts against `from`.
   */
  apply(time: number, from?: ReadonlyMap<string, TrackValue>, weight = 1): void {
    for (const { track, binding, key } of this.bound) {
      const value = TrackSampler.sample(track, time)!, before = weight < 1 ? from?.get(key) : undefined;
      binding.write(before === undefined ? value : TrackSampler.blend(track, before, value, weight));
    }
  }
}
