# AnimationClip (`src/animation/animation-clip.ts`)

This file defines the structure and core logic for an `AnimationClip`, which encapsulates the keyframe data for animating properties across bones or entities.

## Look here to
- How do I calculate the total duration of an `AnimationClip` from its channels?
- What are the valid types for `AnimatedProperty` when defining an `AnimationChannel`?
- Where is the definition for `AnimationChannel` used to define bone movements?
- How is the default `duration` set when creating an `AnimationClip`?

## Not here
- The definition of `AnimationTrack` is imported from `./tracks/animation-track`.
- The specific implementation details of interpolation methods are defined by `AnimationInterpolation` type.

## How it works
### Creating an AnimationClip
1. An `AnimationClip` is instantiated via its `constructor`, requiring a `name` and an array of `channels`.
2. If `duration` is not provided, it is calculated by calling the static method `AnimationClip.durationOf(channels)`.
3. `AnimationClip.durationOf(channels)` iterates through all `AnimationChannel` objects and finds the maximum value of the last element in the `times` array across all channels.
4. Optional `tracks` and `loop` parameters can be provided during construction.

## Changing it
### Modifying the default duration calculation
1. Update the logic within `AnimationClip.durationOf(channels)` if the maximum time calculation needs to change (e.g., handling empty `times` arrays differently).
2. Ensure any calling code that relies on the default duration behavior is updated if the calculation logic is altered.

## Contracts & pitfalls
- The `times` array in `AnimationChannel` must contain time values, and the last element dictates the clip's end time if `duration` is omitted.
- `values` must contain 3 numbers for 'translation'/'scale' or 4 numbers for 'rotation' (quaternion).
- The `target` string in `AnimationChannel` must match an entity name registered with the Animator.

## Configuration
No configuration.
