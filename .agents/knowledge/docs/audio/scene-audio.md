# SceneAudio (`src/audio/scene-audio.ts`)

This file manages the entire audio system for a scene, handling the registration of emitters and listeners, stepping the audio simulation, and interfacing with the underlying audio engine.

## Look here to
- How to register `AudioEmitterBehaviour`s and `AudioListenerBehaviour`s into the scene's audio context.
- Where to modify the voice limiting behavior using `maxVoices` when playing sounds.
- How to trigger sound playback for a specific URI outside of an emitter using `playLoose`.
- How the scene audio state is managed when the parent `Scene` is paused or running (`beforeUpdate`).
- How to ensure audio resources are properly cleaned up when the scene is destroyed (`destroy`).

## Not here
- The definition of an individual sound or clip is in `audio/clip-library.ts` (via `ClipLibrary`).
- The specific logic for an entity's movement or state is handled by `behaviours/entity-behaviour.ts`.
- The core audio engine setup and bus management is defined in `audio/audio-engine.ts` (via `AudioEngine`).
- The camera's transformation data is accessed via `entities/camera.ts` (via `Camera`).

## How it works
### Initialization and Registration
1. `SceneAudio` is instantiated, setting defaults for `engine` and `clips` if not provided in `SceneAudioOptions`.
2. `initialize()` iterates through all entities in the parent `Scene` and calls `_addEmitter` or `_addListener` for any found `AudioEmitterBehaviour` or `AudioListenerBehaviour`.

### Audio Simulation Step (`step`)
1. `followEmitters()` is called to update the position and activity state of all registered emitters based on their current transforms.
2. The current audio engine context time (`now`) and elapsed time (`elapsed`) are calculated.
3. All channels are iterated; each voice advances its state (`voice._advance`) based on `elapsed`.
4. Voices that are not ended (`voice._ended`) are checked for readiness (`voice._ready`); ready voices are added to the `claims` array.
5. `VoicePool.choose(claims, this.maxVoices)` selects the subset of voices that will actually be heard.
6. For every voice claim, if it is selected (`heard.has(voice)`), the channel is opened (`channel.open`) and the voice is woken up (`voice._wake`) and applied (`voice._apply`).
7. All channels are processed to apply their final state (`channel.apply`), and loose channels that become silent are removed.
8. The `hear(nodes)` method updates the listener's filters and volume based on the active listener.

### Scene Lifecycle Management
1. `beforeUpdate()` checks if the scene is running; if not, it calls `Sound.hold('scene')` to pause audio related to the scene.
2. `afterUpdate()` calls `step()` to advance the audio simulation, provided the scene is running.
3. `destroy()` initiates a graceful shutdown: it clears all emitters/listeners, disconnects all audio nodes, and ramps down bus gains over `FAREWELL` seconds before finally closing the context.

## Changing it
### Adjusting Voice Limiting
1. Modify the `maxVoices` property in `SceneAudioOptions` passed to the constructor.
2. If the default of 32 is too high/low, change the default value in the constructor body.

### Changing Emitter Activation Logic
1. Modify the `followEmitters()` method to change the condition for setting `place.active`.
2. If you need to change how `emitter.play()` is triggered, modify the `if (active)` block within `followEmitters()`.

### Modifying Scene Pause Behavior
1. Change the logic inside `beforeUpdate()` to alter how `Sound.release('scene')` or `Sound.hold('scene')` is called based on `(this.parent as Scene).isRunning`.

## Contracts & pitfalls
- The `step()` method relies on `this.lastTime` being correctly set in `afterUpdate()` or `build()` to calculate accurate time deltas.
- The `destroy()` method relies on `FAREWELL` (0.2s) for smooth fading; changing this requires adjusting the `setTimeout` delay.
- The `listener` getter prioritizes the first active listener, falling back to the main camera if no explicit listener is active.
- The `_removeEmitter` method stops looping/infinite sounds using `FAREWELL` delay, which is crucial for clean shutdown.

## Configuration
No configuration.
