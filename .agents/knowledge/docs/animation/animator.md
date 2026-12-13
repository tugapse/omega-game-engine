# Animator (`src/animation/animator.ts`)

This file manages the playback, blending, and application of animation clips across the bones of an entity, allowing for features like crossfading and looping.

## Look here to
- How do I start an animation clip from the beginning, overriding the current state?
- Where is the logic to blend between two animation clips during a crossfade?
- How can I ensure the model stays grounded during movement animations using `inPlace`?
- What is the process for loading animation clips from model URIs defined in `clipUris`?
- How do I register a custom animation clip programmatically at runtime?

## Not here
- The definition of an animation channel or clip sampling logic: found in `src/animation/animation-clip.ts`.
- The base class implementation for entity behavior: `behaviours/entity-behaviour.md`.
- The mechanism for loading model resources: `core/resources/resources.md`.

## How it works
### Loading Animation Clips
1. `initialize()` calls `loadClips()`.
2. `loadClips()` iterates over `this.clipUris`.
3. For each URI, `parseModelPartUri()` extracts model and index information.
4. `Resources.for().getModel(part.modelUri)` fetches the model resource.
5. The corresponding `clip` is retrieved from `model.clips` and added to `this.clips`.
6. If `playOnStart` is true and clips are loaded, `play()` is called with `defaultClip` or the first clip's name.

### Playing a Single Clip
1. `play(nameOrIndex, options)` is called, retrieving the `clip` via `getClip()`.
2. `this.current` is set using `stateFor(clip, options.loop ?? this.loop)`.
3. `this.previous` is set to `null`, and `fadeDuration` is reset to 0.
4. `apply()` is called to immediately pose the bones.

### Crossfading Between Clips
1. `crossFade(nameOrIndex, duration, options)` is called, retrieving the target `clip`.
2. If a current clip exists and `duration > 0`, `this.previous` is set to `this.current`.
3. `this.current` is set to the new state via `stateFor()`.
4. `this.fadeDuration` and `this.fadeTime` are initialized.
5. `advance(elapsed)` is called, which updates both `current` and `previous` states.
6. In `advance()`, the weight `w` is calculated based on `fadeTime / fadeDuration`, and `this.current.weight` is set.
7. `apply()` is called to blend the poses using `mix()`.

### Advancing Time and Posing Bones
1. `update(elapsed)` calls `advance(elapsed)` if the scene is running or `playInEditor` is true.
2. `advance(elapsed)` iterates over `this.current` and `this.previous` (if fading), calling `step(state, dt)`.
3. `step(state, dt)` increments `state.time`. If looping, it wraps time; if not looping, it sets `state.finished = true` and emits `onFinished`.
4. `apply()` is called to calculate the final bone transforms.
5. `apply()` samples channels using `sampleChannel()`, potentially blending from `previous` state if crossfading, and calls `write()` to set the bone's local transform.

## Changing it
### Changing the crossfade duration or behavior
1. Modify the `duration` parameter in `crossFade()` or adjust how `fadeDuration` is set in `crossFade()`.
2. Ensure `advance()` correctly uses the new `fadeDuration` when calculating the weight `w`.
3. If the blending logic needs adjustment, modify `mix()` to change how `Float32Array` values are combined.

### Modifying how bones are identified during animation
1. Update `boneAlias(name)` if new naming conventions (e.g., different delimiters) are introduced in imported model data.
2. Modify `collectBones()` to include or exclude specific entity types when building the `bonesByName` map.
3. Adjust the depth calculation logic within `stateFor()` if the definition of a "root bone" needs to change relative to the entity hierarchy.

## Contracts & pitfalls
- `boneAlias()` assumes that FBX/COLLADA naming conventions are the only variations requiring replacement of `:` with `_`.
- `stateFor()` relies on `this.bonesByName` being populated correctly via `collectBones()` before sampling channels. If bones are added or renamed between calls, `collectBones()` must be called again.
- The `inPlace` logic in `apply()` relies on the root channel being correctly identified by depth comparison in `stateFor()`.
- `crossFade` requires `duration > 0` to initiate blending; otherwise, it defaults to a hard `play()`.

## Configuration
No configuration.
