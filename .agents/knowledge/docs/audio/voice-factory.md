# VoiceFactory (`src/audio/voice-factory.ts`)

This file manages the creation and scheduling of various synthesized audio voices—sine, noise, and sampler—using the Web Audio API, handling envelope shaping and routing to effects buses.

## Look here to
- How to trigger a standard oscillator voice with specific waveform and modulation?
- Where is the logic for calculating the ADSR envelope timing for a voice?
- How to route a voice to the reverb or delay buses for effects processing?
- What parameters control the frequency glide between notes?
- How to ensure audio nodes are properly disconnected after a voice finishes playing?

## Not here
- The definition of `AudioCache` or its methods, which is used for retrieving samples ([audio/voice-factory.ts](/src/audio/voice-factory.ts)).
- The specific implementation of the Web Audio API context or routing destination, which are passed into the constructor.

## How it works
### Triggering a Synth Voice
1. Call `triggerSynthVoice(waveform, note, startTime, prevFrequency?)`.
2. `createSubGraph` is called to build the core processing chain (envelope, filter, panner) and calculate `stopTime`.
3. An `OscillatorNode` is created, its type set, and its frequency is set/ramped based on `note.glideTime` and `prevFrequency`.
4. If LFO parameters exist, an LFO oscillator and gain node are created and connected to modulate the oscillator's frequency.
5. The oscillator is connected through the subgraph destination, and `attachCleanup` is called to schedule disconnection.
6. The oscillator is started and stopped at the calculated times.

### Triggering a Noise Voice
1. Call `triggerNoiseVoice(note, startTime)`.
2. `createSubGraph` is called to build the core processing chain.
3. A `BufferSourceNode` is created, assigned the buffer from `getWhiteNoiseBuffer()`, and set to loop.
4. The source is connected through the subgraph destination, and `attachCleanup` is called.
5. The source is started and stopped at the calculated times.

### Triggering a Sampler Voice
1. Call `triggerSamplerVoice(sampleId, note, startTime, rootFrequency?)`.
2. `createSubGraph` is called to build the core processing chain.
3. A `BufferSourceNode` is created, assigned the buffer retrieved from `audioCache.get(sampleId)`.
4. The playback rate is calculated based on `note.frequency` against `rootFrequency` and set on the source node.
5. The source is connected through the subgraph destination, and `attachCleanup` is called.
6. The source is started and stopped at the calculated times.

### Building the Core Subgraph
1. Call `createSubGraph(note, startTime, duration, isNoise?)`.
2. `VoiceFactory.envelopeTiming` is called to determine ADSR timestamps.
3. Core nodes (`envelopeGain`, `filter`, `panner`) are created.
4. Filter type is set ('highpass' for noise, 'lowpass' otherwise), and cutoff/Q are set based on `note` parameters.
5. Envelope gain is scheduled using `linearRampToValueAtTime` based on the calculated envelope timings.
6. Nodes are connected: `envelopeGain` -> `filter` -> `panner` -> `routingDestination`.
7. `routeParallelSends` is called to handle optional effects routing.

## Changing it
### Modifying Envelope Timing Behavior
1. Modify the logic within `VoiceFactory.envelopeTiming` to change how `attack`, `release`, or `sustainEnd` are calculated based on `rawDuration` or `isNoise`.
2. Ensure that any downstream logic relying on `EnvelopeTiming` (e.g., in `createSubGraph`) is updated if the structure changes.

### Adding a New Voice Type (e.g., FM Synthesis)
1. Implement a new public method, similar to `triggerSynthVoice`, that accepts the new voice parameters.
2. Inside the new method, call `createSubGraph` to get the base chain.
3. Add the specific synthesis logic (e.g., creating FM oscillators) and connect them into the subgraph destination.
4. Update `ownedNodes` tracking and ensure `attachCleanup` is called.

### Changing Default Effect Mix Levels
1. Modify the hardcoded gain multipliers within `routeParallelSends` (e.g., `note.reverbMix * 0.7` or `note.delayMix * 0.6`).
2. If these multipliers should be configurable, introduce a new configuration setting read by `VoiceFactory`.

## Contracts & pitfalls
- The `note` object passed to trigger methods must contain `frequency` and `duration` for proper scheduling, though fallbacks exist.
- The `createSubGraph` relies on `VoiceFactory.envelopeTiming` to correctly calculate `stopTime`; deviations here will cause audio artifacts.
- `attachCleanup` assumes that the source node has an `addEventListener` or `onended` property; if a custom node type is used, this cleanup logic may fail.
- Distortion curve generation in `makeDistortionCurve` uses a fixed resolution (`n_samples = 2048`); changing this requires updating the curve definition.

## Configuration
No configuration.
