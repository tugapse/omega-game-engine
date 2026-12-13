# AudioEngineDiagnostics (`src/audio/audio-diagnostics.ts`)

This file contains the `AudioEngineDiagnostics` class, which orchestrates a battery of tests to verify the functionality of the audio engine, cache, voice factory, and sequencer clock.

## Look here to
- How do I verify the core audio graph initialization and master volume setting?
- Where is the procedure for testing if a procedurally generated sample is correctly registered and retrieved from the cache?
- What are the specific parameters required to test both dry and wet synth voice triggering?
- How can I check the accuracy of the background Web Worker clock timing?
- Which components must be injected into `AudioEngineDiagnostics` to run the tests?

## Not here
- The specific implementation details of the `AudioEngine` initialization are in [engine.md](/engine.md).
- The structure of the cached audio buffers is managed by `AudioCache`.
- The specific logic for generating procedural sine waves is contained within `testProceduralCacheRegistration`.

## How it works
### Running the Diagnostic Suite
1. `runDiagnosticSuite` starts by logging the suite start.
2. It calls `testCoreInitialization` to verify the `AudioEngine` context and set master volume.
3. It calls `testProceduralCacheRegistration` to generate and register a sine wave into `AudioCache`.
4. It calls `testSynthVoiceTriggers` to schedule instant and delayed synth voice events via `VoiceFactory`.
5. It calls `testSamplerVoiceTriggers` to schedule pitch-shifted playback of a cached sample via `VoiceFactory`.
6. It calls `testSequencerClockAccuracy` to start the `SequencerClock` and trigger synthetic notes on each tick until four ticks are processed, then stops the clock.
7. If any step throws an error, the entire suite catches it and logs the failure message.

### Testing Core Initialization
1. `testCoreInitialization` calls `this.engine.initialize()`.
2. It retrieves the `AudioContext` from `this.engine.getContext()`. If null, it throws an error.
3. It logs the sample rate and calls `this.engine.setMasterVolume(0.9)`.

### Testing Procedural Cache Registration
1. `testProceduralCacheRegistration` retrieves the `AudioContext` from `this.engine.getContext()`.
2. It generates a 0.5s sine wave buffer.
3. It calls `this.cache.register('diag_synth_click', buffer)`.
4. It verifies registration by checking `this.cache.has('diag_synth_click')` and retrieving the buffer.

### Testing Synth Voice Triggers
1. `testSynthVoiceTriggers` retrieves the current time (`ctx.currentTime`).
2. It calls `this.factory.triggerSynthVoice` for a 'sine' voice immediately.
3. It calls `this.factory.triggerSynthVoice` for a 'sawtooth' voice scheduled 0.25 seconds in the future, including delay/reverb parameters.

### Testing Sampler Voice Triggers
1. `testSamplerVoiceTriggers` retrieves the current time (`ctx.currentTime`).
2. It calls `this.factory.triggerSamplerVoice` twice, once for native pitch and once for an octave-up pitch, targeting the 'diag_synth_click' sample.

### Testing Sequencer Clock Accuracy
1. `testSequencerClockAccuracy` creates a Promise wrapper.
2. It calls `this.clock.start` with a callback function.
3. Inside the callback, it logs the tick details and calls `this.factory.triggerSynthVoice` for a triangle wave at the scheduled `time`.
4. When `tick` reaches 3 (for 4 total ticks), it calls `this.clock.stop()` and resolves the Promise.

## Changing it
### Modifying the Diagnostic Sequence Order
1. Change the order of calls within `runDiagnosticSuite` to alter the sequence of tests.
2. Ensure any necessary setup or teardown logic is added around the modified flow.

### Changing the Clock Tick Count
1. Modify the `targetTicks` variable inside `testSequencerClockAccuracy` to test a different number of clock cycles.

## Contracts & pitfalls
- `runDiagnosticSuite` must be called in response to a user gesture to satisfy browser audio constraints.
- The `AudioContext` must successfully instantiate within `testCoreInitialization`; failure throws immediately.
- The cache registration key `'diag_synth_click'` must be used consistently between `testProceduralCacheRegistration` and `testSamplerVoiceTriggers`.
- The `testSequencerClockAccuracy` relies on `this.clock.stop()` being called exactly after the final tick to prevent resource leaks.

## Configuration
No configuration.
