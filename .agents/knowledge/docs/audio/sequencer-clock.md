# SequencerClock (`src/audio/sequencer-clock.ts`)

This file manages the timing and scheduling of audio events using a dedicated Web Worker to maintain a consistent clock rate based on BPM settings.

## Look here to
- How to start the clock and provide a callback for scheduled events.
- Where to adjust the BPM, ticksPerBeat, lookaheadMs, or overlapMs.
- How to stop the clock and clean up the associated Web Worker.
- How to handle clock drift or throttling when the main thread is delayed.

## Not here
- The definition of `AudioContext` or its methods, which are passed into the constructor.
- The implementation details of the Web Worker's internal logic, beyond its message handling.

## How it works
### Starting the Clock
1. Call `start(callback)`: Checks if already running; sets `isRunning` to true; sets `onScheduleCallback`; initializes `currentTick` to 0; sets `nextTickTime` to `audioContext.currentTime + 0.05`.
2. Calls `scheduleAhead()`: Immediately schedules the first lookahead window.
3. Calls `spawnWorker()`: Creates and starts the background Web Worker.
4. Posts 'start' message to the worker, initiating its interval timer.

### Scheduling Ahead Loop
1. `scheduleAhead()`: Calculates `stepDuration` and `lookaheadSec`.
2. Checks for throttling: If `nextTickTime` is significantly behind `now`, it calculates and skips stale ticks, updating `currentTick` and `nextTickTime`.
3. Enters a `while` loop: Continues as long as `nextTickTime` is within the lookahead window of `now`.
4. Inside loop: If `onScheduleCallback` exists, it executes the callback with current tick, next time, and step duration.
5. Calls `advanceTick()`: Increments `nextTickTime` by `stepDuration` and increments `currentTick`.

### Worker Tick Handling
1. The Web Worker fires a 'tick' message at the interval defined by `overlapMs`.
2. The `worker.onmessage` handler receives 'tick' and calls `scheduleAhead()` on the main thread.

## Changing it
### Adjusting Clock Timing Parameters
1. Modify the `ClockConfig` object passed to the `SequencerClock` constructor, or use `setBpm(newBpm)` to change the BPM dynamically.
2. If changing `lookaheadMs` or `overlapMs`, ensure the corresponding values in the `ClockConfig` are updated, as these drive the timing logic in `scheduleAhead` and the worker interval respectively.

### Modifying the Tick Callback
1. Update the function passed to `start(callback)`.
2. Ensure the callback signature matches `(tick: number, time: number, stepDuration: number)`.

## Contracts & pitfalls
- The `audioContext` passed to the constructor must be a valid, initialized `AudioContext` instance.
- The `start()` method relies on the Web Worker being successfully spawned and receiving the 'start' message.
- If the main thread is heavily throttled, the logic in `scheduleAhead()` handles skipping ticks, but large, sustained throttling could lead to timing inaccuracies.
- `setBpm(newBpm)` enforces bounds: BPM must be between 20 and 300 inclusive.

## Configuration
No configuration.
