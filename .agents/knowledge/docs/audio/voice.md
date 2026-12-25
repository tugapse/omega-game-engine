# AudioVoice (`src/audio/voice.ts`)

This file defines the `AudioVoice` class, which manages a single playback instance of a sound, handling timing, volume, pitch, and audio node lifecycle for both buffered clips and script-generated audio nodes.

## Look here to
- How to change the fade-out duration when calling `stop()` on an `AudioVoice`.
- Where to modify the pitch calculation logic used by `AudioVoice` via the `rate` getter.
- How to ensure a sound plays correctly when its source is a `Promise<AudioBuffer | null>`.
- Where the `AudioVoice` transitions from loading/ready to actively playing (`_wake`).

## Not here
- The definition of `VoiceSource` itself, which is a type alias.
- The implementation details of `SmoothParam` or `BaseAudioContext`.
- The logic for how `AudioVoice` is managed or advanced by external systems (e.g., `SceneAudio`).

## How it works
### Initialization Flow
1. An `AudioVoice` is constructed using `settings`, a `source` (`VoiceSource`), and optional `options`.
2. If `source` is a script node (`'node' in source`), `this.node` is set directly.
3. If `source.clip` is a `Promise`, the promise is awaited; upon resolution, if the buffer exists, `this.buffer` is set; otherwise, `_end()` is called.
4. If `source.clip` is a direct `AudioBuffer`, `this.buffer` is set immediately.

### Playback Advancement Flow (`_advance`)
1. If `this.ended` or `this.stopAt` is set, the function returns immediately.
2. If `!this.buffer`, the function returns.
3. If `!this.begun`, `this.begun` is set to true, and the function returns (initialization step).
4. Otherwise, `this.offset` is advanced by `dt * this.rate`.
5. If `this.offset` exceeds `this.buffer.duration`:
    a. If `this.loop` is true, `this.offset` wraps around (`%= this.buffer.duration`).
    b. If not looping, `_end(true)` is called, and `onEnded` is executed.

### Stopping Flow (`stop`)
1. Checks if the voice is already ended or scheduled to stop (`this.stopAt !== null`).
2. If `this.live` exists, `this.stopAt` is set to `now + Math.max(EDGE, fade)`.
3. The gain's scheduled values are canceled, and a linear ramp is scheduled from the current value to 0 at `this.stopAt`.

### Audio Node Activation Flow (`_wake`)
1. Checks if `this.live` is already set or if the voice is not ready (`!this._ready`).
2. A `GainNode` is created, and a `SmoothParam` (`level`) is initialized based on `this.volume`.
3. If `this.node` exists, it is connected to the gain.
4. If `this.node` does not exist, an `AudioBufferSourceNode` is created, configured with the buffer and loop option, and started at `this.offset`. A `SmoothParam` (`rate`) is created for its playback rate.
5. `this.live` is populated with the created nodes, parameters, and context.

## Changing it
### Adjusting the sound fade-out time
1. Modify the `fade` parameter passed to `stop(fade)`.
2. If you wish to change the minimum fade time, adjust the constant `EDGE` at the top of the file.

### Changing the pitch calculation
1. Modify the private `rate` getter in `AudioVoice`.
2. Ensure that any external system relying on `this.rate` respects the `Math.min(8, Math.max(0.05, ...))` bounds.

### Modifying how a loading clip resolves
1. Locate the `else if (source.clip instanceof Promise)` block in the constructor.
2. Change the logic inside the `.then()` callback to handle the `buffer` differently or trigger an early exit if the promise resolves to null.

## Contracts & pitfalls
- The `_advance` method relies on `dt` and `now` being accurate context times provided by the caller.
- If `this.node` is present, it must be a valid `AudioNode` that can be connected to the gain.
- When stopping, the fade-out uses `EDGE` as a minimum duration, which is critical for preventing clicks.
- The `rate` getter clamps the pitch between 0.05 and 8, which is a hard limit on pitch modification.
- If `this.node` is used, the `_wake` method connects it directly; if `this.buffer` is used, it creates and starts a `BufferSourceNode`.

## Configuration
No configuration.
