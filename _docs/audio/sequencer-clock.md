## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SequencerClock** | [audio/sequencer-clock.ts](/audio/sequencer-clock.ts) |

This component is responsible for managing the timing and scheduling of musical events within an audio application. It acts as a master clock, calculating the precise timing for musical steps based on a configured BPM and ticks per beat. Its primary responsibility is to drive a scheduling loop that informs other parts of the system when the next musical event should occur.

It functions as a core timing service within the audio engine architecture. It utilizes a dedicated Web Worker to handle the periodic ticking mechanism, ensuring that the main thread remains unblocked while maintaining precise timing synchronization with the `AudioContext`. It interfaces with consumers via the `onScheduleCallback` to deliver tick events.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ClockConfig` | Interface | Defines the configuration parameters for the sequencer, including BPM, ticks per beat, and lookahead/overlap timing in milliseconds. |
| `SequencerClock` | Class | Manages the clock state, scheduling, and worker interaction for rhythmic timing. |
| `SequencerClock.start(callback)` | Method | Initializes the clock, sets the internal callback for scheduling events, and starts the timing worker. |
| `SequencerClock.stop()` | Method | Halts the timing worker and resets the clock state. |
| `SequencerClock.setBpm(newBpm)` | Method | Updates the BPM, clamping the value between 20 and 300. |
| `SequencerClock.getBpm()` | Method | Returns the current configured BPM. |
| `SequencerClock.getTick()` | Method | Returns the current sequential tick count. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The clock operates by calculating the duration of a single step (`getStepDuration`) based on BPM and ticks per beat. The `scheduleAhead` method continuously checks if the `nextTickTime` is within the lookahead window relative to the current audio time. If it is, it invokes the provided callback with the current tick, time, and step duration, then advances the tick and time. The actual ticking mechanism is delegated to a Web Worker, which uses `setInterval` based on the `overlapMs` configuration.
- **Side Effects:** The code spawns a Web Worker (`spawnWorker`) to manage periodic timing events. It interacts with the `AudioContext` to determine timing boundaries (`audioContext.currentTime`). It mutates internal state (`isRunning`, `currentTick`, `nextTickTime`).
- **Error Handling:** The `setBpm` method implements input validation by clamping the provided BPM value to a safe range [20, 300].

## 4. Dependencies & Configuration
**Environment & Configuration:**
- None

**Module Dependencies:**
- **Standard/External:** `Worker`, `Blob`, `URL` (Browser APIs)
- **Internal:** None