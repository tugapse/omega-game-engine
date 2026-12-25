# Animator (`src/animation/animator.ts`)

This file implements the `Animator` class, which manages the playback, blending, and application of animation clips to entity bones based on configured URIs or runtime controllers.

## Look here to
- How do I change the default clip played when the animator starts?
- Where do I modify the logic for crossfading between two animation clips?
- How can I hook into events like state changes or clip completion?
- How is the bone mapping handled when loading clips from model files?
- What needs to change if I want to support a new type of animation property besides translation, scale, or rotation?

## Not here
- The definition of an animation clip or channel: found in `src/animation/animation-clip.ts`.
- The logic for state machine transitions: found in `src/animation/controller/animator-state-machine.ts`.
- The core resource loading mechanism: found in `src/core/resources/resources.ts`.

## How it works
### Initialization and Loading
1. `Animator` initializes by calling `super.initialize()` and then asynchronously calls `loadClips()`.
2. `loadClips()` iterates over `clipUris`, calling `readClip()` for each URI.
3. `readClip()` attempts to load the clip either as a model part animation or as a standalone animation file via `Resources.for().getAnimation()`.
4. Loaded clips are stored in `this.clips`, potentially renamed using `clipNames`.
5. If `playOnStart` is true and a controller is present, `stateMachine()` is used to enter the default state, calling `enterState()`. Otherwise, `play(this.defaultClip || clips[0].name)` is called.

### Runtime Update Flow
1. `update(elapsed)` calls `advance(elapsed)` if the scene is running or `playInEditor` is true.
2. `advance(elapsed)` first calls `runController()` to check for state transitions based on current clip progress.
3. It then iterates over `this.current` and `this.previous` states, calling `step()` for each.
4. `step()` advances the clip time (`state.time`) and tracks total played time (`state.played`), setting `finished` or emitting `onLoop` if necessary.
5. If `previous` exists, the fade weight (`w`) is calculated based on `fadeTime` vs `fadeDuration`.
6. `apply()` is called to synchronize transforms. It samples both clips using `AnimationSampler.sample()`, blends them via `mix()` if crossfading, and writes the final result to the bone using `write()`.

### State Transition Flow
1. `useController(controller)` sets the controller and calls `stateMachine()`.
2. `stateMachine()` ensures an `AnimatorStateMachine` instance exists or updates it if the controller changes.
3. `runController()` queries the state machine (`machine.next(normalized)`) using the current clip's normalized progress.
4. If a transition occurs, `playState()` is called, which initiates a crossfade (`crossFade()`) or immediate play (`play()`).

## Changing it
### Modifying Crossfade Behavior
1. Modify the `crossFade` method in `Animator` to change how `this.previous` and `this.current` are set up.
2. Adjust the logic in `advance()` where `this.fadeTime` is incremented and the weight `w` is calculated.
3. If the blend logic needs modification, adjust the `mix` method to change how `Float32Array` values are combined.

### Changing Clip Loading Source
1. Modify `readClip(uri)` to introduce a new resource type check before attempting to load the clip.
2. If a new loading path is added, ensure error handling in `readClip` correctly warns about the failure without stopping other clip loads.
3. Update `loadClips()` to handle the new clip type and correctly update `this.clips`.

## Contracts & pitfalls
- The `inPlace` flag relies on `Animator.firstKey(channel)` to correctly identify the root bone's initial position for translation anchoring.
- Bone mapping relies on `Animator.boneAlias(name)` to handle discrepancies between FBX and COLLADA naming conventions.
- When crossfading, the `weight` calculation in `advance()` depends strictly on `fadeDuration` being set correctly during the initial `crossFade` call.
- `stateFor` relies on `collectBones()` being called if bone targets are missing, which can trigger a potentially expensive hierarchy scan.

## Configuration
No configuration.
