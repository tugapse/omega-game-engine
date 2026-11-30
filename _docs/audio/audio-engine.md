## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **AudioEngine** | [src/audio/audio-engine.ts](/src/audio/audio-engine.ts) |

This component serves as the core abstraction layer for managing all audio processing within the application. Its primary responsibility is to instantiate, configure, and maintain the entire Web Audio API graph, including master output chains, categorized sub-mix buses (synth, sfx, music), and dedicated return effect buses (reverb, delay). It solves the complex problem of audio routing by providing a structured, high-level interface for other parts of the application to interact with the soundscape.

The `AudioEngine` acts as a central service within the application architecture. It is initialized early to build the static routing topology, allowing other components to safely acquire references to specific nodes (like `GainNode`s or `AnalyserNode`s) via public getters. It manages the lifecycle of the `AudioContext`, ensuring it is correctly suspended or resumed based on user interaction requirements.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `AudioEngineConfig` | Interface | Defines configuration parameters for the engine, such as `sampleRate` and `latencyHint`. |
| `AudioEngine` | Class | Manages the entire audio graph. Provides methods to initialize, suspend, resume, and retrieve specific routing nodes. |
| `initialize()` | Method | Asynchronously resumes the `AudioContext` if it is in a 'suspended' state, typically required after a user gesture. |
| `suspend()` | Method | Asynchronously suspends the `AudioContext` to free up system resources. |
| `resume()` | Method | Asynchronously resumes a suspended `AudioContext`. |
| `getContext()` | Method | Returns the underlying `AudioContext`. |
| `getAnalyser()` | Method | Returns the master `AnalyserNode` for frequency/time domain analysis. |
| `getSynthBus()` | Method | Returns the `GainNode` controlling the synth sub-mix volume. |
| `getSfxBus()` | Method | Returns the `GainNode` controlling the SFX sub-mix volume. |
| `getMusicBus()` | Method | Returns the `GainNode` controlling the music sub-mix volume. |
| `getReverbBus()` | Method | Returns the `ConvolverNode` used for the reverb return effect. |
| `getDelayBus()` | Method | Returns the `DelayNode` used for the delay return effect. |
| `setMasterVolume(value: number)` | Method | Sets the gain level of the master volume node, clamping the value between 0 and 1. |
| `setBusVolume(category: 'synth' | 'sfx' | 'music', value: number)` | Method | Sets the gain level for a specific sub-mix bus, clamping the value between 0 and 2. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The engine constructs its graph in three phases: first, building the master chain (`GainNode` -> `DynamicsCompressorNode` -> `AnalyserNode` -> `ctx.destination`); second, configuring parallel FX return buses (Reverb via `ConvolverNode` and Delay via a feedback loop); and third, setting up categorized summing buses (`GainNode`s) that feed into the master chain. The `generateSyntheticImpulseResponse` method procedurally creates a buffer to avoid external file loading.
- **Side Effects:** Mutates the global state of the browser's `AudioContext` (suspending/resuming it) and establishes connections between various audio processing nodes, which affects the real-time audio output stream.
- **Error Handling:** The constructor handles the instantiation of `AudioContext` by checking for `window.AudioContext` or `window.webkitAudioContext`. The `initialize` method explicitly checks `this.ctx.state` before attempting to resume.

## 4. Dependencies & Configuration
**Environment & Configuration:**
- No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `AudioContext`, `GainNode`, `DynamicsCompressorNode`, `AnalyserNode`, `ConvolverNode`, `DelayNode`, `AudioBuffer`, `AudioContextOptions`.
- **Internal:** None.