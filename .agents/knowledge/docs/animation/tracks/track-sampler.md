# TrackSampler (`src/animation/tracks/track-sampler.ts`)

This file provides static utilities for sampling animation track values at specific times, mixing values between keyframes, and handling rotational interpolation logic.

## Look here to
- implement a custom easing function for animation tracks
- understand how `TrackSampler.sample` determines the interpolated value at a given time
- modify the logic for shortest path rotation interpolation (`TrackSampler.turn`)
- change how rotation equivalence is determined (`TrackSampler.sameRotation`)

## Not here
- The definition of `AnimationTrack` or its structure: defined in `./animation-track`.
- The core transformation logic: handled by `Transform` in [core/transform.md].
- The specific easing functions: defined within the `EASES` object in this file.

## How it works
### Sampling a track value
1. `TrackSampler.sample` is called with an `AnimationTrack` and a `time`.
2. `TrackSampler.keyAt` finds the index `i` of the keyframe at or before `time` within the track's keys.
3. If no keys exist, `undefined` is returned.
4. If `to` keyframe does not exist or `time` is before `from` keyframe time, `from.value` is returned.
5. The interpolation factor `t` is calculated: `(time - from.time) / (to.time - from.time)`.
6. The easing factor `part` is calculated using `EASES[from.ease](t)`.
7. If `TrackSampler.isShortest(track)` is true, `TrackSampler.turn` is used; otherwise, `TrackSampler.mix` is used.

### Blending two track values
1. `TrackSampler.blend` is called with a track, `from` value, `to` value, and a `weight`.
2. If `to` is boolean or string, it is returned immediately.
3. If `TrackSampler.isShortest(track)` is true, `TrackSampler.turn` is used.
4. If the track is a rotation and both values are arrays, `TrackSampler.nearestAngles` calculates the nearest equivalent angles, and `TrackSampler.mix` is used on those.
5. Otherwise, `TrackSampler.mix` is used directly.

## Changing it
### Implementing a new easing curve
1. Define a new function matching the signature `(t: number) => number`.
2. Add this function to the `EASES` object, mapping it to a new `KeyEase` type.
3. Update `TrackSampler.static readonly eases` if necessary to include the new key.

### Altering rotation shortest path logic
1. Modify `TrackSampler.turn` to change how quaternions are generated or how `quat.slerp` is called.
2. If the change affects how rotation equivalence is checked, also review `TrackSampler.sameRotation`.

## Contracts & pitfalls
- `TrackSampler.sample` returns `undefined` if the track has no keys.
- `TrackSampler.mix` assumes that if both inputs are arrays, they have the same length.
- `TrackSampler.turn` requires inputs to be arrays and `part` to be positive; otherwise, it returns `from`.
- `TrackSampler.nearestAngles` relies on the assumption that the difference between `far(other)` and `far(same)` is greater than or equal to `1e-3` to determine the correct path.

## Configuration
No configuration.
