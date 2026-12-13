# AudioEngine (`src/audio/audio-engine.ts`)

This file manages the entire Web Audio API graph, handling master output, routing signals into categorized sub-mix buses (synth, sfx, music), and managing global effects returns like reverb and delay.

## Look here to
- How do I ensure the audio context starts running after a user clicks a button?
- Where can I adjust the master volume or the volume of the synth/sfx/music categories?
- How is the master output chain structured (Gain -> Compressor -> Analyser)?
- What parameters control the synthetic impulse response for the reverb bus?
- How do I get direct access to the AnalyserNode for frequency analysis?

## Not here
- Logic for creating or routing individual sound sources (e.g., oscillators, buffers) is handled elsewhere.
- Specific configuration for the `AudioContextLatencyCategory` is defined externally.

## How it works
### Initialization Flow
1. The `AudioEngine` constructor is called, accepting an `AudioEngineConfig`.
2. An `AudioContext` (`this.ctx`) is instantiated using the provided configuration (sampleRate, latencyHint).
3. `buildMasterGraph()` is called to create the main output chain: `masterVolumeNode` $\rightarrow$ `dynamicsCompressor` $\rightarrow$ `masterAnalyser` $\rightarrow$ `ctx.destination`.
4. `buildFXReturnBuses()` is called to set up parallel chains, connecting the `reverbReturnBus` and `delayReturnBus` to the `masterVolumeNode`.
5. `buildSubMixBuses()` is called to create categorized summing nodes (`synthSubBus`, `sfxSubBus`, `musicSubBus`), connecting them to the `masterVolumeNode`.

### Context Activation Flow
1. The `initialize()` method is called.
2. It checks if `this.ctx.state` is `'suspended'`.
3. If suspended, `this.ctx.resume()` is awaited to activate the audio thread.

### Context Suspension Flow
1. The `suspend()` method is called.
2. It checks if `this.ctx.state` is `'running'`.
3. If running, `this.ctx.suspend()` is awaited to free system resources.

## Changing it
### Adjusting Master Output Processing
1. Modify the `buildMasterGraph()` method to change the default values for `masterVolumeNode.gain`, `dynamicsCompressor` parameters (threshold, ratio, etc.), or `masterAnalyser.fftSize`.
2. If changing the structure (e.g., adding a new node), ensure the connection sequence (`.connect()`) is updated correctly.

### Modifying Sub-Mix Bus Gain Limits
1. Modify the `setBusVolume` method to change the upper bound of the volume control (currently `2`) or the lower bound (currently `0`) for synth, sfx, or music buses.
2. If changing the allowed categories, update the type definition in `setBusVolume` and the corresponding logic in the method body.

### Changing Reverb Characteristics
1. Modify the `generateSyntheticImpulseResponse` method to alter the default `duration` or `decay` parameters passed during the call to `this.reverbReturnBus.buffer = ...`.

## Contracts & pitfalls
- The `AudioContext` is instantiated immediately upon `AudioEngine` construction, meaning graph topology is fixed early.
- The `initialize()` method *must* be called from within a user gesture handler to successfully resume the suspended context.
- The `setBusVolume` method clamps input values between 0 and 2; inputs outside this range will be silently clipped.
- The `generateSyntheticImpulseResponse` creates a synthetic buffer; if external, high-quality impulse responses are required, this method must be replaced or bypassed.

## Configuration
- `sampleRate`: Controls the sample rate of the `AudioContext`. Default is derived from browser/system capabilities if unset.
- `latencyHint`: Controls the latency preference for the `AudioContext` upon creation. Defaults to `'interactive'` if not provided.
