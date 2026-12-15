# VoiceFactory (`src/audio/voice-factory.ts`)

This file manages the creation and scheduling of various synthesized audio voices (sine, noise, sampler) using the Web Audio API, handling envelope shaping and effects routing.

## Look here to
- How to trigger a standard oscillator voice with frequency modulation (glide).
- Where to find the logic for calculating ADSR envelope timing for different voice types.
- How to configure parallel audio sends for reverb, delay, or distortion effects.
- What to do to ensure audio nodes are properly disconnected after a voice finishes playing.
- How to use the `AudioCache` to retrieve pre-loaded samples for sampler voices.

## Not here
- The definition of `AudioCache` itself: see [audio/voice-factory.ts](/src/audio/voice-factory.ts) for its usage.
- The implementation details of the Web Audio API context: managed by the `AudioContext` passed into the constructor.
- The definition of `OscillatorType`: this is an external type expected by the input `note` object.

## How it works
### Triggering a Synth Voice
1. Call `triggerSynthVoice` with a `waveform`, `note`, `startTime`, and optional `prevFrequency`.
2. `createSubGraph` is called to build the core processing chain (envelope, filter, panner) and calculate envelope timings using `computeEnvelopeTiming`.
3. An `OscillatorNode` is created, its type is set, and frequency is set/ramped based on `note.glideTime` and `prevFrequency`.
4. If LFO parameters exist (`note.lfoDepth > 0` and `note.lfoRate > 0`), an LFO oscillator and gain node are created and connected to modulate the oscillator's frequency.
5. The oscillator is connected through the subgraph destination (`dest`) to the routing destination.
6. `attachCleanup` is called to schedule disconnection upon voice end.
7. The oscillator is started and stopped at the calculated `stopTime`.

### Triggering a Noise Voice
1. Call `triggerNoiseVoice` with a `note` and `startTime`.
2. `createSubGraph` is called to build the core processing chain.
3. A `BufferSourceNode` is created and assigned the white noise buffer retrieved via `getWhiteNoiseBuffer()`.
4. The source is connected through the subgraph destination (`dest`) to the routing destination.
5. `attachCleanup` is called to schedule disconnection upon voice end.
6. The source is started and stopped at the calculated `stopTime`.

### Triggering a Sampler Voice
1. Call `triggerSamplerVoice` with a `sampleId`, `note`, `startTime`, and optional `rootFrequency`.
2. The sample buffer is retrieved from `this.audioCache.get(sampleId)`.
3. `createSubGraph` is called to build the core processing chain.
4. A `BufferSourceNode` is created and assigned the retrieved sample buffer.
5. The playback rate is calculated based on `note.frequency` relative to `rootFrequency` and set on the source.
6. The source is connected through the subgraph destination (`dest`) to the routing destination.
7. `attachCleanup` is called to schedule disconnection upon voice end.
8. The source is started and stopped at the calculated `stopTime`.

### Core Voice Subgraph Creation
1. `createSubGraph` first calls `computeEnvelopeTiming` to determine envelope stages.
2. Core nodes (`envelopeGain`, `filter`, `panner`) are instantiated.
3. Filter type is set to 'highpass' for noise or 'lowpass' otherwise; cutoff frequency and Q are set based on `note` parameters.
4. Panning is set based on `note.pan`.
5. Envelope gain is scheduled: ramp up to `peakVolume` at `attackEnd`, hold until `sustainEnd`, and ramp down to 0 at `noteEnd`.
6. The chain is connected: `envelopeGain` -> `filter` -> `panner` -> `this.routingDestination`.
7. `routeParallelSends` is called to handle effects routing.

### Effect Routing
1. `routeParallelSends` checks for `note.reverbMix > 0` and `this.reverbBus` to create a send gain and route to the reverb bus.
2. It checks for `note.delayMix > 0` and `this.delayBus` to create a send gain and route to the delay bus.
3. If `note.distortionMix > 0`, a `WaveShaper` is created using `makeDistortionCurve`, and a send gain routes the signal to the destination.

## Changing it
### Modifying Envelope Timing Logic
1. Modify the calculation within `computeEnvelopeTiming` to change how `attack`, `release`, or `stopTime` are derived from `rawDuration` or `isNoise`.
2. Ensure that any calling code relying on the output structure of `EnvelopeTiming` is compatible with the new timing values.

### Changing Default Voice Parameters
1. Adjust the default values used in `createSubGraph` for parameters like `note.cutoff` (default 2000) or `note.pan` (default 0).
2. If changing defaults, verify that the `note` object passed to `triggerSynthVoice` or `triggerSamplerVoice` still provides necessary values or that the fallback logic is robust.

### Adding a New Effect Type
1. Implement a new check within `routeParallelSends` for the new effect's mix parameter (e.g., `note.newEffectMix`).
2. Instantiate the necessary Web Audio nodes for the new effect (e.g., `ctx.createBiquadFilter`).
3. Connect the source node to the new effect send gain, and the send gain to the appropriate bus or the main `routingDestination`.
4. Update `ownedNodes` accumulation within `routeParallelSends`.

## Contracts & pitfalls
- The `note` object passed to trigger functions must contain `frequency` and `duration` for basic operation, or provide sensible defaults for pitch calculation (e.g., `note.frequency || 440`).
- The `AudioContext` must be initialized and running when the `VoiceFactory` is instantiated.
- If `this.reverbBus` or `this.delayBus` are not provided in the constructor, parallel sends for those effects will be skipped silently.
- The `attachCleanup` mechanism relies on the source node supporting `addEventListener` or having a defined `onended` property; failure to disconnect nodes can lead to audio artifacts or resource leaks.
- Distortion curve generation relies on `amount` being non-negative; negative values are not explicitly handled in `makeDistortionCurve`.

## Configuration
No configuration.
