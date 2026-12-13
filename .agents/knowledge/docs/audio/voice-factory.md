# VoiceFactory (`src/audio/voice-factory.ts`)

This file manages the instantiation and triggering of various synthesized and sampled audio voices (sine, noise, sampler) within an audio graph, handling envelope shaping and effects routing.

## Look here to
- how to trigger a standard oscillator voice with frequency modulation (LFO)
- where to find the logic for click-free envelope timing calculation
- how to configure the routing of parallel effects like reverb or distortion
- how to trigger a noise-based voice using a pre-generated buffer
- how to load and trigger a specific sample using `sampleId`

## Not here
- The definition of `AudioContext` or `AudioNode` types.
- The implementation details of `AudioCache` (see [audio/audio-cache.md](/src/audio/audio-cache.md)).
- The definition of the `note` object structure beyond its usage in this file.

## How it works
### Triggering a Synth Voice
1. `triggerSynthVoice` calculates a safe start time (`safeStart`) against `this.audioContext.currentTime`.
2. It calls `createSubGraph` to build the core signal path (Envelope -> Filter -> Panner -> RoutingDestination), receiving the necessary `stopTime`.
3. It creates an `OscillatorNode`, sets its type, and applies frequency ramping if `note.glideTime` is present, using `prevFrequency` if available.
4. If LFO parameters (`note.lfoDepth`, `note.lfoRate`) are set, an LFO oscillator and gain node are created, connected to the oscillator's frequency, and started/stopped.
5. The oscillator is connected to the subgraph destination, cleanup is attached, and the oscillator is started/stopped.

### Triggering a Noise Voice
1. `triggerNoiseVoice` calculates a safe start time.
2. It calls `createSubGraph` for noise, which sets the filter type to 'highpass'.
3. It retrieves a pre-generated white noise buffer via `this.getWhiteNoiseBuffer()`.
4. A `BufferSourceNode` is created, connected to the subgraph destination, cleanup is attached, and it is started/stopped.

### Triggering a Sampler Voice
1. `triggerSamplerVoice` calculates a safe start time.
2. It retrieves the required `AudioBuffer` from `this.audioCache` using `sampleId`.
3. It calls `createSubGraph` for the sampler, which sets the filter type to 'lowpass'.
4. A `BufferSourceNode` is created, its buffer is set, and its playback rate is adjusted based on the desired frequency relative to `rootFrequency`.
5. The source is connected to the subgraph destination, cleanup is attached, and it is started/stopped.

### Building the Core SubGraph
1. `createSubGraph` calculates envelope timings using `computeEnvelopeTiming`.
2. It initializes the core nodes: `envelopeGain`, `filter`, and `panner`.
3. The filter type is set based on `isNoise`. Cutoff and Q are set based on `note` parameters.
4. The envelope gain is ramped up (attack), held (sustain), and ramped down (release) based on the calculated timing.
5. The nodes are connected: `envelopeGain` -> `filter` -> `panner` -> `this.routingDestination`.
6. `routeParallelSends` is called to handle optional reverb, delay, and distortion sends.

### Handling Parallel Effects Sends
1. `routeParallelSends` checks for `note.reverbMix` and `this.reverbBus` to create a send gain, connecting the source to the reverb bus.
2. It checks for `note.delayMix` and `this.delayBus` to create a delay send, connecting the source to the delay bus.
3. If `note.distortionMix` is present, a `WaveShaper` is created using `makeDistortionCurve`, and a distortion send path is created, connecting the source to the routing destination.

## Changing it
### Modifying Envelope Behavior
1. Adjust the logic inside `computeEnvelopeTiming` to change how `attack`, `release`, or `sustainEnd` are calculated based on `rawDuration` or `isNoise`.
2. If changing the timing logic affects how the gain ramps, ensure the `peakVolume` calculation in `createSubGraph` remains consistent with the new timing endpoints.

### Altering Default Voice Parameters
1. Modify the default values used when accessing `note` properties (e.g., changing the default `cutoff` in `createSubGraph` or the default `frequency` in `triggerSynthVoice`).
2. If changing a default, ensure the corresponding `note` property in the calling context is updated or that the fallback logic is documented.

### Changing Distortion Curve Generation
1. Modify the mathematical formula within `makeDistortionCurve` to alter the shape of the distortion curve.
2. If changing the curve shape, verify that the `amount` parameter passed to `makeDistortionCurve` (derived from `note.distortionMix`) still maps correctly to the desired effect intensity.

## Contracts & pitfalls
- The `note` object must contain `duration` for envelope calculation; otherwise, a default duration of 0.1 is used in `computeEnvelopeTiming`.
- The `routingDestination` provided in the constructor must be a valid `AudioNode` for all voice triggers to connect to successfully.
- The `AudioCache` must contain the requested `sampleId` buffer for `triggerSamplerVoice`, or the voice will fail to play.
- `attachCleanup` relies on the source node supporting `addEventListener` or having a standard `onended` property; failure to disconnect nodes can cause audio artifacts on global buses.
- Distortion curve generation uses a fixed sample resolution of 2048; changing this requires updating the `n_samples` constant.

## Configuration
No configuration.
