# Animator (`src/animation/animator.ts`)

This file implements the `Animator` component, which manages the loading, playback, blending, and application of animation clips to an entity's bones.

## Look here to
- How to initiate a crossfade between two animation clips.
- Where to configure the list of animation clips available to the animator (`clipUris`).
- How to hook into animation lifecycle events like state change or clip completion.
- How to read or modify the current animation playback time (`time`).
- How to use an external state machine (`controller`) to drive animation transitions.
- How to ensure the animation does not move the model horizontally while animating (using `inPlace`).

## Not here
- The definition of an animation clip itself: found in `./animation-clip`.
- The logic for state transitions based on parameters: handled by `AnimatorStateMachine` (`./controller/animator-state-machine.md`).
- The low-level math for quaternion interpolation: handled by `gl-matrix` (`quat`).
- The mechanism for loading resources from URIs: handled by `Resources` (`../core/resources/resources.md`).

## How it works
### Loading Clips on Initialization
1. `initialize()` calls `loadClips()`.
2. `loadClips()` iterates over `clipUris`, calling `readClip(uri)` for each URI.
3. `readClip(uri)` parses the URI using `ModelPartUri.parse()` to check if it's a model-specific animation or attempts to load it via `Resources.for().getAnimation(uri)`.
4. Loaded clips are stored in `this.clips`, and `this.current` and `this.previous` states are updated via `renewed()`.
5. If `playOnStart` is true and a controller exists, `stateMachine()` is built, `machine.resetValues()` is called, and `enterState()` is called on the default state. Otherwise, `play()` is called on the default clip.

### Playing a Clip (Immediate Play)
1. `play(nameOrIndex, options)` finds the target `AnimationClip` using `getClip()`.
2. It creates a new `PlayState` using `stateFor()`.
3. `this.current` is set to this new state, `this.previous` is set to `null`, and `fadeDuration` is set to 0.
4. `apply()` is called to immediately write the new pose.

### Crossfading Between Clips
1. `crossFade(nameOrIndex, duration, options)` finds the target `AnimationClip`.
2. If a current clip exists and `duration > 0`, `this.previous` is set to `this.current`.
3. `this.current` is set to the new state created by `stateFor()`.
4. `this.fadeDuration` and `this.fadeTime` are initialized.
5. `advance(elapsed)` is called, which manages the blending logic in `apply()`.

### Updating Animation State
1. `update(elapsed)` calls `advance(elapsed)`.
2. `advance(elapsed)` first calls `runController()` to check for state transitions driven by the controller.
3. It then iterates over `[this.current, this.previous]`, calling `step(state, dt)` for each.
4. `step()` advances the clip time (`state.time`) and updates `state.played`. It handles looping or setting `state.finished` and emitting `onLoop` or `onFinished`.
5. If `this.previous` exists, the blend weight (`w`) is calculated based on `fadeTime / fadeDuration`, and `this.current.weight` is updated.
6. `apply()` is called to write the final blended transforms to the bones.

## Changing it
### Changing the default animation clip on start
1. Modify the `defaultClip` property on the `Animator` instance.
2. If `playOnStart` is true, ensure the logic in `loadClips()` correctly picks up the new `defaultClip` name when initializing the state machine or calling `play()`.

### Implementing a custom state machine transition logic
1. Implement the transition logic within the provided `AnimatorControllerData` structure, as this file only interacts with the machine via `stateMachine()`.
2. Ensure the `AnimatorStateMachine` correctly calls `enterState()` when a transition is triggered, using the `enterState(name, duration)` method.

### Modifying how bone targets are found
1. Adjust the logic inside `stateFor()` to change how `targets` are resolved from `clip.channels`.
2. If the bone alias logic needs changing, update `Animator.boneAlias()` in the static helper methods.

## Contracts & pitfalls
- The `Animator` relies on `this.parent` existing to correctly perform bone collection (`collectBones()`) and apply transforms.
- `inPlace` logic relies on `Animator.firstKey(channel)` returning valid data for the root channel calculation.
- When using `crossFade`, the blend weight (`w`) is calculated based on `fadeTime / fadeDuration`; if `fadeDuration` is zero or negative, the blend might not behave as expected, defaulting to an immediate switch via `play()`.
- When serializing/deserializing, the `controller` must be handled by `AnimatorControllers.clone()` and `AnimatorControllers.normalize()` to prevent circular references or incorrect state loading.

## Configuration
No configuration.
