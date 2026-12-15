# AudioEngine (`src/audio/audio-engine.ts`)

This file manages the entire Web Audio API graph, handling master output, routing for distinct sound categories (synth, SFX, music), and parallel return effects like reverb and delay.

## Look here to
- How do I configure the `AudioContext` sample rate or latency hint when creating the engine?
- Where do I find the nodes for the synth, SFX, or music sub-mix buses to connect sources?
- What is the correct procedure to start or stop audio playback using `initialize()` and `suspend()`?
- How can I programmatically adjust the overall master volume or a specific sub-mix bus volume?
- Where is the logic for generating the synthetic impulse response for the reverb?

## Not here
- The main application logic that *uses* the engine to play sounds is not defined here; look at [engine.ts](/engine.md).
- The definition of `AudioContextLatencyCategory` is external to this file.

## How it works
### Engine Initialization Flow
1. An `AudioEngine` instance is created, receiving an optional `AudioEngineConfig`.
2. The `AudioContext` (`this.ctx`) is instantiated immediately, respecting `sampleRate` and `latencyHint` from the configuration.
3. The engine calls `buildMasterGraph()`, `buildFXReturnBuses()`, and `buildSubMixBuses()` to construct the entire audio topology.
4. To start audio, `initialize()` must be called, which checks if `this.ctx.state` is 'suspended' and calls `this.ctx.resume()` if necessary.

### Master Graph Construction Flow
1. `buildMasterGraph()` creates `masterVolumeNode`, `dynamicsCompressor`, and `masterAnalyser`.
2. Connections are established sequentially: `masterVolumeNode` $\rightarrow$ `dynamicsCompressor` $\rightarrow$ `masterAnalyser` $\rightarrow$ `this.ctx.destination`.
3. Default values are set on the compressor (threshold: -12, ratio: 12) and volume (0.8).

### FX Return Bus Construction Flow
1. `buildFXReturnBuses()` creates the `reverbReturnBus` (ConvolverNode) and `delayReturnBus` (DelayNode).
2. The reverb bus is initialized using `generateSyntheticImpulseResponse(2.0, 2.0)` and connected to `masterVolumeNode`.
3. The delay bus creates a feedback loop: `delayReturnBus` $\rightarrow$ `delayFeedbackGain` $\rightarrow$ `delayReturnBus`, and the output is also routed to `masterVolumeNode`.

### Sub-Mix Bus Construction Flow
1. `buildSubMixBuses()` creates `synthSubBus`, `sfxSubBus`, and `musicSubBus` (all GainNodes).
2. Each sub-mix bus is connected directly to `masterVolumeNode`, allowing category-specific volume control.

## Changing it
### Adjusting Default Compressor Settings
1. Modify the `threshold`, `knee`, `ratio`, `attack`, or `release` values within `buildMasterGraph()`.
2. Ensure any components feeding into the master chain are aware of the new expected dynamic range.

### Changing the Reverb Characteristics
1. Modify the parameters passed to `generateSyntheticImpulseResponse` (e.g., duration or decay).
2. If loading external impulse responses is desired, modify `buildFXReturnBuses()` to load a buffer instead of calling `generateSyntheticImpulseResponse`.

### Modifying Sub-Mix Bus Routing
1. Change the connection target in `buildSubMixBuses()` if a bus needs to route to a different node than `masterVolumeNode`.
2. If a new category is needed, add a new `GainNode` instance, update the constructor logic, and add a corresponding getter/setter.

## Contracts & pitfalls
- The `AudioContext` is created in a suspended state by default; `initialize()` *must* be called via a user gesture handler to start playback.
- The master volume is clamped between 0 and 1 via `setMasterVolume()`.
- Sub-mix bus volumes are clamped between 0 and 2 via `setBusVolume()`.
- The delay feedback loop in `buildFXReturnBuses()` is hardcoded with a gain of 0.4; changing this affects the perceived decay time of the delay effect.
- `generateSyntheticImpulseResponse` relies on `this.ctx.sampleRate` being correctly set during construction.

## Configuration
No configuration.
