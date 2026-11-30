## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **AudioEngineDiagnostics** | [src/audio/audio-diagnostics.ts](/src/audio/audio-diagnostics.ts) |

This component serves as a comprehensive diagnostic suite for the core audio processing pipeline. Its primary responsibility is to execute a series of targeted tests—including hardware initialization checks, memory caching validation, synthesizer routing tests, sampler pitch-shifting verification, and clock precision measurement—to ensure the entire audio stack is functioning correctly under various operational loads.

It acts as a high-level service orchestrator within the application architecture. It consumes instances of several critical sub-systems, such as the [AudioEngine](/src/audio/audio-engine.md), [AudioCache](/src/audio/audio-cache.md), [SequencerClock](/src/audio/sequencer-clock.md), and [VoiceFactory](/src/audio/voice-factory.md), to systematically test their integrated behavior.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `AudioEngineDiagnostics` | Class | Manages the execution of the full diagnostic battery suite. |
| `runDiagnosticSuite()` | Method | Executes all diagnostic tests sequentially. Must be called in response to a user gesture to satisfy browser audio constraints. Returns a Promise that resolves upon completion or rejects if any test fails. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `runDiagnosticSuite` method orchestrates five distinct private tests. `testCoreInitialization` verifies the existence and sample rate of the `AudioContext`. `testProceduralCacheRegistration` generates a sine wave buffer and registers it in the cache. `testSynthVoiceTriggers` schedules asynchronous voice events with different parameters. `testSamplerVoiceTriggers` schedules sample playback with specific frequency and pitch-shift parameters. Finally, `testSequencerClockAccuracy` uses a Promise wrapper to run the `SequencerClock` for a fixed number of ticks, triggering audio events on each tick.
- **Side Effects:** Interacts heavily with external state by calling methods on injected dependencies (`engine.initialize()`, `cache.register()`, `factory.triggerSynthVoice()`, etc.). It also uses `console.log` and `console.error` for reporting status and failures.
- **Error Handling:** The main `runDiagnosticSuite` method wraps the entire test sequence in a `try...catch` block, logging any encountered error message via `console.error`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:**
- [AudioCache](/src/audio/audio-cache.md)
- [AudioEngine](/src/audio/audio-engine.md)
- [SequencerClock](/src/audio/sequencer-clock.md)
- [VoiceFactory](/src/audio/voice-factory.md)