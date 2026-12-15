# AudioEngineDiagnostics (`src/audio/audio-diagnostics.ts`)

This file provides a comprehensive suite of tests to verify the functionality and integrity of the entire audio engine stack, including hardware initialization, memory caching, synthesizer routing, sampler pitch-shifting, and sequencer clock precision.

## Look here to
- How do I ensure the core audio context initializes correctly?
- Where can I test if the `AudioCache` successfully registers and retrieves a procedurally generated buffer?
- How do I verify that both dry and wet synthesizer voice triggers are scheduled correctly?
- What is the procedure for testing the accuracy of the background `SequencerClock`?
- Where is the entry point to run the full diagnostic battery?

## Not here
- The core audio engine implementation details are in [engine.md](/engine.md).
- The specific implementation of the `AudioCache` is located in its own module.
- The `VoiceFactory` implementation details are external to this diagnostics suite.

## How it works
### Running the Diagnostic Suite
1. `runDiagnosticSuite()` is called, logging the start of the battery.
2. `testCoreInitialization()` runs, which calls `this.engine.initialize()` and checks for a valid `AudioContext`.
3. `testProceduralCacheRegistration()` executes, generating a sine wave buffer, registering it via `this.cache.register()`, and verifying its presence.
4. `testSynthVoiceTriggers()` schedules two voice triggers using `this.factory.triggerSynthVoice()` at specific times (`now` and `now + 0.25`).
5. `testSamplerVoiceTriggers()` schedules two voice triggers using `this.factory.triggerSamplerVoice()`, testing pitch shifts.
6. `testSequencerClockAccuracy()` initiates the clock via `this.clock.start()`, which triggers synthetic voices on each tick, and resolves upon reaching 4 ticks.
7. If any step throws, the `try...catch` block in `runDiagnosticSuite()` logs the failure.

### Core Initialization Flow
1. `testCoreInitialization()` calls `this.engine.initialize()`.
2. It retrieves the context via `this.engine.getContext()`. If null, it throws an error.
3. It sets the master volume using `this.engine.setMasterVolume(0.9)`.

## Changing it
### Modifying the Clock Tick Count
1. Locate `testSequencerClockAccuracy()`.
2. Change the `targetTicks` variable from `4` to the desired number.
3. Verify that the logic inside the callback correctly checks `if (tick >= targetTicks - 1)` to ensure the clock stops at the correct point.

### Altering Voice Trigger Parameters
1. Modify the parameters passed to `this.factory.triggerSynthVoice()` or `this.factory.triggerSamplerVoice()` within `testSynthVoiceTriggers()` or `testSamplerVoiceTriggers()`.
2. Ensure the expected timing offsets (`now + 0.25` or `now + 0.6`) are adjusted if the test scenario requires different delays.

## Contracts & pitfalls
- `runDiagnosticSuite()` must be called in response to a user gesture to satisfy browser audio constraints.
- `testCoreInitialization()` relies on `this.engine.getContext()` returning a non-null `AudioContext` object.
- The clock test (`testSequencerClockAccuracy`) relies on the callback provided to `this.clock.start()` being executed sequentially and reliably by the Web Worker.
- The procedural buffer generation in `testProceduralCacheRegistration()` assumes a standard 440Hz sine wave generation formula is sufficient for validation.

## Configuration
No configuration.
