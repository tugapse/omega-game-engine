# TrackPlayer (`src/animation/tracks/track-player.ts`)

This class manages and applies a set of animation tracks to a specific root entity, determining how track values affect entity properties over time.

## Look here to
- determine which animation tracks are associated with a specific root entity
- find the mechanism for applying blended animation values to entities at a given time
- understand how a track's unique identifier (`keyOf`) is generated
- see how `TrackSampler` is used to retrieve values for a given time

## Not here
- The definition of an `AnimationTrack` or `TrackValue` ([./animation-track.md]).
- The logic for resolving bindings between a track and an entity ([./track-binding.md]).
- The implementation details of sampling or blending values ([./track-sampler.md]).

## How it works
### Initialization
1. The `TrackPlayer` is constructed with a `root` entity and an array of `tracks`.
2. For each `track`, `TrackBinding.resolve` is called to check if a binding exists for the `root`.
3. If a `binding` is found, the track, binding, and a generated key are stored in the internal `this.bound` array.

### Retrieving Values at Time
1. The `valuesAt(time)` method iterates over `this.bound`.
2. For each bound track, `TrackSampler.sample` is called with the input `time` to get a `TrackValue`.
3. These key-value pairs are collected into and returned as a `Map<string, TrackValue>`.

### Applying Values
1. The `apply(time, from, weight)` method iterates over `this.bound`.
2. `TrackSampler.sample` retrieves the current track `value` at `time`.
3. If `weight < 1`, the system checks `from` for a previous value (`before`).
4. If `before` exists, `TrackSampler.blend` is used to calculate the final value; otherwise, the sampled `value` is used.
5. The resulting value is written to the entity via `binding.write()`.

## Changing it
### Modifying how tracks are bound to an entity
1. Modify the constructor logic to change the condition under which `TrackBinding.resolve` is called or what it accepts.
2. Ensure any changes to `TrackBinding.resolve` are reflected in [./track-binding.md].

### Changing the value blending logic during application
1. Modify the `apply` method to change the conditional logic for using `from` or the default value.
2. If the blending formula itself needs changing, update [./track-sampler.md].

## Contracts & pitfalls
- The constructor assumes that if `TrackBinding.resolve` returns null, no animation should be applied for that track to the root.
- The `valuesAt` method relies on `TrackSampler.sample` returning a non-null value (`!`).
- The `apply` method relies on `TrackSampler.sample` returning a non-null value (`!`) for the current track value.
- The `apply` method's blending behavior depends on the contract of `TrackSampler.blend` and the presence of the `from` map.

## Configuration
No configuration.
