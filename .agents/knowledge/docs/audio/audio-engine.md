# AudioEngine (`src/audio/audio-engine.ts`)

This file manages the entire Web Audio API graph, handling master output, routing for sound categories (synth, SFX, music), and parallel return effects like reverb and delay.

## Look here to
- How do I change the default compressor settings applied to the master output?
- Where do I connect a custom processing chain before the master volume?
- How can I change the sample rate or latency hint when initializing the engine?
- What is the correct way to activate the audio context after initialization?
- How do I adjust the volume for the 'sfx' or 'music' sub-mix buses?

## Not here
- Logic for creating impulse responses: handled by `ReverbImpulse` ([./impulse.md]).
- General engine lifecycle management: related to `engine.ts` ([engine.md]).

## How it works
### Engine Instantiation and Graph Setup
1. The `AudioEngine` constructor is called with an optional `AudioEngineConfig`.
2. An `AudioContext` (`this.ctx`) is created, using provided `sampleRate` or `latencyHint`, or falling back to a browser default context.
3. `buildMasterGraph()` is called: `GainNode` (masterVolumeNode) -> `DynamicsCompressorNode` -> `AnalyserNode` -> `AudioContext.destination`. The `mixBus` connects into the `masterVolumeNode`.
4. `buildFXReturnBuses()` is called: Sets up the `ConvolverNode` (reverb) and `DelayNode` (delay) with feedback loops, both connecting into the `mixBus`.
5. `buildSubMixBuses()` is called: Creates three `GainNode`s (`synthSubBus`, `sfxSubBus`, `musicSubBus`), each connecting into the `mixBus`.

### Initializing Audio Context
1. The `initialize()` method checks if `this.ctx.state` is 'suspended'.
2. If suspended, it calls `this.ctx.resume()` to activate the audio thread.

### Setting Custom Mix Insert
1. `setMixInsert()` first disconnects the current connections on `this.mixBus` and the previous insert's output.
2. It updates `this.mixInsert` to the new provided structure.
3. It connects `this.mixBus` to the new insert's input (or directly to `this.masterVolumeNode` if no insert is provided).
4. It connects the new insert's output to `this.masterVolumeNode`.

## Changing it
### Adjusting Master Compressor Defaults
1. Modify the default values within the `buildMasterGraph()` method for `threshold`, `knee`, `ratio`, `attack`, or `release` when accessing `this.config.compressor`.
2. If you want to change the default values used when `compressor` is omitted, update the hardcoded defaults in `buildMasterGraph()`.

### Adding a New Sound Category Bus
1. Define a new entry in the `AudioBus` type union.
2. Add a new private `GainNode` instance (e.g., `newCategorySubBus`) to `AudioEngine`.
3. In `buildSubMixBuses()`, instantiate the new bus and connect it to `this.mixBus`.
4. Implement a corresponding getter method (e.g., `getNewCategoryBus()`) and update `getBus()` to handle the new category.

## Contracts & pitfalls
- The `AudioContext` must be explicitly activated via `initialize()` after construction, as it starts in a suspended state.
- `setMixInsert()` requires careful disconnection logic; failure to disconnect previous nodes can lead to audio artifacts or graph corruption.
- The `masterVolume` default is 0.8, but `setMasterVolume` uses `SmoothParam.glide` for smooth transitions.
- Sub-mix bus volumes can be set up to 2.0, which exceeds the standard 0-1 gain range.

## Configuration
- `sampleRate`: Controls the sample rate of the `AudioContext`. Default: Unset (browser default).
- `latencyHint`: Controls the desired latency of the `AudioContext`. Default: 'interactive'.
- `masterVolume`: Controls the initial overall volume. Default: 0.8.
- `compressor`: An object allowing overriding `threshold`, `knee`, `ratio`, `attack`, or `release` for the master compressor. Defaults are hardcoded within `buildMasterGraph()`.
