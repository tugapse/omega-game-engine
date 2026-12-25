# Sound (`src/audio/sound.ts`)

This file manages the global audio state, providing static methods for playing sounds, controlling volume, and handling browser audio context unlocking based on user interaction.

## Look here to
- How do I play a sound at a specific world position?
- Where do I set the global volume for the 'music' or 'sfx' buses?
- How can I ensure audio starts playing after the user has interacted with the page?
- What is the mechanism for pausing all sounds globally (holding)?
- How do I preload an audio asset before it is needed?

## Not here
- The implementation details of the audio processing graph: found in [engine.ts](/engine.md).
- The definition of individual sound clips: found in the `ClipLibrary` instance within this file.
- The specific types for sound options: defined in `./emission`.

## How it works
### Initializing Audio Engine
1. Accessing `Sound.engine` triggers initialization if `Sound.output` is null, `Sound.unlocked` is true, and `AudioContext` is available.
2. The `AudioEngine` is instantiated with specific compressor settings.
3. `Sound.applyVolumes()` is called to set initial volumes on the engine.
4. `Sound.drive()` is called to resume or suspend the audio context based on current holds/scene state.

### Handling User Unlock
1. If `Sound.unlocked` is false, `Sound.listen()` attaches global event listeners for `pointerdown`, `pointerup`, `touchend`, and `keydown` to the `window`.
2. When an event fires, the `touch` handler calls `Sound.unlock()`.
3. `Sound.unlock()` sets `Sound.touched = true`, calls `Sound.drive()`, and executes all registered listeners via `Sound.unlockListeners`.

### Scene Management Flow
1. Calling `Sound.setScene(scene)` updates `Sound.current`.
2. If `scene` is provided, `Sound.listen()` is called to start listening for user input if not already listening.
3. If `scene` is null, a timeout is set (`IDLE` seconds) which, upon expiry, calls `Sound.hold('idle')`.
4. `Sound.drive()` is called to resume or suspend the context based on the new scene state or holds.

## Changing it
### Modifying Audio Context Initialization
1. Modify the `AudioEngine` constructor arguments within `Sound.engine` getter to change default compressor settings or master volume.
2. Ensure `Sound.applyVolumes()` is called after any change to `Sound.mute` or `Sound.volumes` to reflect the new state immediately.

### Changing Idle Timeout Behavior
1. Adjust the constant `IDLE` to change how long the audio hardware waits before being held when no scene is active.
2. If the idle timeout logic needs to change (e.g., to use a different mechanism), modify the logic within `Sound.setScene` where `setTimeout` is used.

## Contracts & pitfalls
- `Sound.playAt` and `Sound.play` return `null` if `Sound.current` is null, meaning they rely on `Sound.setScene` having been called first.
- Audio playback is blocked until `Sound.unlocked` is true, which requires a user gesture handled by `Sound.listen()`.
- `Sound.setVolume` clamps volume values between 0 and 1, but the internal logic for `master` bus clamping is specific (`Math.min(bus === 'master' ? 1 : 2, ...)`).
- `Sound.drive()` relies on `Sound.output` being available and the browser context supporting `suspend()`/`resume()`.

## Configuration
No configuration.
