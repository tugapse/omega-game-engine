# Animator (`src/animation/animator.ts`)

This file manages the playback, blending, and application of animation clips to the bones of an entity, acting as the primary animation controller for a model.

## Look here to
- How do I register animation clips either via model URIs or directly in code?
- How do I initiate a smooth transition between two animation clips (crossfade)?
- Where can I find the bone mapping used to drive the animation targets?
- How is the animation state persisted when saving/loading the entity?
- How can I modify the behavior when the model is animated in the editor without running the scene?

## Not here
- The definition of an `AnimationClip` or `AnimationChannel` is in `./animation-clip`.
- The underlying bone structure and transform manipulation logic is in [core/transform.ts](/core/transform.md).
- The resource loading mechanism for model parts is handled by [core/model/model-data.ts](/core/model/model-data.md).

## How it works
### Initialization and Loading
1. The `Animator` initializes by calling `super.initialize()` from [behaviours/entity-behaviour.ts](/behaviours/entity-behaviour.md).
2. If `playInEditor` is true, the parent's `updateInEditor` flag is set.
3. `loadClips()` is called, which iterates over `clipUris`.
4. For each URI, `parseModelPartUri` extracts model and index information.
5. `Resources.for().getModel(part.modelUri)` fetches the model data from [core/resources/resources.ts](/core/resources/resources.md).
6. The clip is extracted from the model and added to `this.clips`.
7. If `playOnStart` is true and clips are loaded, `play()` is called with `defaultClip` or the first clip.

### Animation Update Flow
1. `update(elapsed)` is called, which calls `advance(elapsed)` unless the scene is not running and `playInEditor` is false.
2. `advance(elapsed)` iterates over `this.current` and `this.previous` states, calling `step()` on each.
3. `step(state, dt)` advances the clip's time (`state.time += dt`).
4. If looping, time wraps around; if not looping, `state.finished` is set and `onFinished` is emitted.
5. If `this.previous` exists, `fadeTime` is incremented, and the crossfade weight (`w`) is calculated.
6. `apply()` is called to process the resulting states.
7. `apply()` iterates over channels in `current.clip`.
8. If `previous` exists, `sampleChannel` is used to calculate the previous state's influence (`from`), and `mix()` blends it into the current state's result (`to`) using `current.weight`.
9. `write()` applies the final calculated transformation vector to the target bone's local transform in [core/transform.ts](/core/transform.md).

### Crossfade Flow
1. `crossFade()` is called, setting `this.previous` to `this.current` and setting `this.current` to the new state.
2. `fadeDuration` and `fadeTime` are initialized.
3. `advance()` uses `fadeTime` to calculate the blend weight (`w`) between `previous` and `current` during subsequent updates.

## Changing it
### Modifying how clips are loaded from URIs
1. Change the logic inside `loadClips()` if the URI parsing needs to handle new model part structures.
2. Ensure `parseModelPartUri` in [core/model/model-data.ts](/core/model/model-data.md) is updated if URI formats change.
3. If the resource fetching needs to change, modify the call to `Resources.for().getModel()`.

### Changing the crossfade behavior
1. Adjust the default duration in `crossFade()` or modify the logic in `advance()` to change how `fadeTime` accumulates or how `w` is calculated.
2. If the blend logic needs modification, alter the `mix()` method, specifically the quaternion interpolation (`quat.slerp`).

### Changing the inPlace root bone logic
1. Modify the condition checking for `rootChannel` within `stateFor()` to change which bone is considered the root.
2. Update the logic in `apply()` to change how `this.value` or `this.blendA` is populated when `this.inPlace` is true.

## Contracts & pitfalls
- Bone names must match exactly or be convertible via `boneAlias()` (replacing `:` with `_`) for mapping to work correctly.
- The `inPlace` logic relies on finding the root bone via depth calculation relative to the entity's parent transform.
- The `mix()` function assumes that if `channel.property` is 'rotation', the input vectors are valid quaternion components for `quat.slerp`.
- When crossfading, the state of `this.previous` is discarded once `current.weight >= 1` in `advance()`.
- `collectBones()` must be called before `stateFor()` if the bone hierarchy might have changed since the last animation setup.

## Configuration
No configuration.
