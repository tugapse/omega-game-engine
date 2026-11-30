## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **VoiceFactory** | [src/audio/voice-factory.ts](/src/audio/voice-factory.ts) |

This component is responsible for synthesizing and managing various types of synthesized audio voices—including standard oscillators, noise generators, and sampled sounds—based on musical note parameters. Its primary responsibility is to encapsulate the complex logic of routing these generated audio signals through a defined signal chain, which includes envelopes, filters, panning, and optional effects like reverb, delay, and distortion.

The `VoiceFactory` acts as a core audio synthesis service within the application's audio processing layer. It relies on an `AudioContext` for generation, an `AudioCache` (specifically [AudioCache](/src/audio/audio-cache.ts.md) in the architecture) for sample retrieval, and a designated `routingDestination` node to feed the final processed audio into the main output chain.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `VoiceTriggerOptions` | Interface | Defines optional parameters for voice triggering, such as frequency, duration, volume, and various effect mix levels (reverb, delay, distortion, chorus, glide, LFO). |
| `VoiceFactory` | Class | Manages the creation and triggering of different types of synthesized audio voices (oscillator, noise, sampler). |
| `triggerSynthVoice` | Method | Creates and starts an oscillator voice, applying frequency modulation (including glide) and optional LFO modulation based on the provided note parameters. Returns the created `OscillatorNode`. |
| `triggerNoiseVoice` | Method | Creates and starts a continuous white noise source, routing it through the defined sub-graph. Returns the created `AudioBufferSourceNode`. |
| `triggerSamplerVoice` | Method | Creates and starts a buffer source using a specific sample ID from the cache, adjusting playback rate based on the target frequency. Returns the created `AudioBufferSourceNode`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The factory uses `createSubGraph` to build a processing chain for each voice, which includes an ADSR-like envelope gain, a BiquadFilter, and a StereoPanner. Parallel sends are managed by `routeParallelSends` to inject signals into external buses (reverb, delay) or apply distortion via a `WaveShaper`. Pitch modulation can be applied via LFOs or frequency ramps.
- **Side Effects:** Interacts heavily with the Web Audio API (`AudioContext`, `AudioNode` creation, starting/stopping nodes). It mutates internal state by caching generated noise buffers and distortion curves.
- **Error Handling:** No explicit exception handling is present; the methods rely on the underlying Web Audio API to manage node lifecycle and parameter changes.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None (Relies on browser/Web Audio API globals).
- **Internal:** [AudioCache](/src/audio/audio-cache.ts.md)