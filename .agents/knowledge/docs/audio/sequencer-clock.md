# SequencerClock (`src/audio/sequencer-clock.ts`)

This file manages the precise timing and scheduling of audio events by utilizing a dedicated Web Worker to drive a periodic timing loop synchronized with the Web Audio API's clock.

## Look here to
- How to adjust the BPM range (20 to 300) for the sequencer.
- Where to modify the lookahead time (`lookaheadMs`) or overlap time (`overlapMs`) for scheduling windows.
- How to implement a custom callback function that receives tick number, scheduled time, and step duration.
- How to initiate or halt the timing loop using `start()` and `stop()`.
- How to handle timing drift when the main thread is delayed during scheduling.

## Not here
- The specific implementation details of the Web Worker's internal timing logic (it is defined inline within `spawnWorker`).
- The definition of `AudioContext` itself; it must be provided upon instantiation.

## How it works
### Starting the Clock
1. The user calls `start(callback)`, setting `isRunning` to true and initializing `currentTick` to 0.
2. `nextTickTime` is set to `audioContext.currentTime + 0.05` to prevent scheduling in the past.
3. `scheduleAhead()` is immediately called to populate the initial lookahead window.
4. `spawnWorker()` creates and initializes the Web Worker, and `this.worker?.postMessage('start')` begins the periodic 'tick' messages from the worker.
5. When the worker sends a 'tick' message, the `this.worker.onmessage` handler calls `scheduleAhead()`.

### Scheduling Ahead
1. `scheduleAhead()` calculates `stepDuration` and the `lookaheadSec` based on `config`.
2. It checks for timing drift: if `this.nextTickTime` is significantly behind `now`, it calculates and skips stale ticks, updating `currentTick` and `nextTickTime`.
3. It loops while `this.nextTickTime` is within the lookahead window.
4. Inside the loop, `onScheduleCallback` is invoked with the current state.
5. `advanceTick()` is called to increment `nextTickTime` and `currentTick` for the next iteration.

### Stopping the Clock
1. The user calls `stop()`.
2. `this.worker?.postMessage('stop')` signals the worker to clear its interval.
3. `this.worker?.terminate()` forcibly stops the worker thread, and `isRunning` is set to false.

## Changing it
### Adjusting Timing Parameters
1. Modify the `ClockConfig` object passed to the constructor, or call `setBpm(newBpm)` to change the BPM.
2. If changing `lookaheadMs` or `overlapMs`, ensure the new values are compatible with the existing audio buffer sizes and processing latency requirements.
3. If changing the scheduling interval, modify the `interval` variable inside the string literal passed to `spawnWorker()`.

### Changing the Tick Callback Logic
1. Implement the desired logic within the function passed to `start()`.
2. Ensure the callback respects the provided `tick`, `time`, and `stepDuration` parameters, as these define the state of the sequencer at that moment.

## Contracts & pitfalls
- The `AudioContext` provided to the constructor must be operational and synchronized with the system clock for timing to be accurate.
- The `spawnWorker()` method relies on `Worker` and `Blob` being defined in the environment; if not, the worker will not initialize.
- The `scheduleAhead()` logic assumes that if the main thread is delayed, skipping ticks is the desired behavior to prevent scheduling bursts.
- The BPM setter clamps values between 20 and 300; inputs outside this range will be silently corrected.

## Configuration
No configuration.
