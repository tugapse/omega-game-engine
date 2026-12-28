# ProgramQueue (`src/core/loading/program-queue.ts`)

This file manages the scheduling and execution flow of program links, determining whether they execute immediately or are batched across multiple animation frames.

## Look here to
- how to force all waiting programs to run at once instead of frame-by-frame
- what controls the threshold for batching programs across frames
- how to trigger the execution of waiting programs when the batching period ends
- how to execute a program link synchronously or asynchronously based on the current queue state

## Not here
- The specific implementation of frame timing: handled by `betweenFrames` ([./between-frames.ts](/src/core/loading/between-frames.md)).
- The definition of a program link function: provided by the caller to `ProgramQueue.run`.

## How it works
### Immediate Execution Flow
1. A caller invokes `ProgramQueue.run(link)`.
2. If `ProgramQueue.spreading` is 0 (i.e., not in frame-batching mode), the `link` function is executed immediately, and the result is returned via a Promise.

### Frame-Batched Execution Flow
1. A caller invokes `ProgramQueue.run(link)` while `ProgramQueue.spreading > 0`.
2. The execution logic (`turn`) is wrapped and pushed into `ProgramQueue.waiting`.
3. `ProgramQueue.work()` is called, which sets `ProgramQueue.running = true`.
4. `ProgramQueue.work()` enters a loop that continues as long as `ProgramQueue.waiting.length` is greater than 0.
5. Inside the loop, `betweenFrames()` is awaited, pausing execution until the next frame.
6. A time measurement starts (`start = performance.now()`).
7. A nested loop executes, calling `ProgramQueue.waiting.shift()!()` for every waiting link as long as the time elapsed since `start` is less than `ENOUGH` (8ms).
8. Once the time limit is hit or the queue is empty, the loop terminates, and `ProgramQueue.running` is set to `false`.
9. When `ProgramQueue.end()` is called, if `ProgramQueue.spreading` becomes 0, any remaining items in `ProgramQueue.waiting` are executed immediately.

## Changing it
### Adjusting the Frame Batching Threshold
1. Modify the constant `ENOUGH` in `src/core/loading/program-queue.ts` to change the maximum time (in ms) allowed for batch execution within a single frame cycle.

### Changing Batching Behavior
1. Modify the static methods `ProgramQueue.begin()` and `ProgramQueue.end()` in `src/core/loading/program-queue.ts` to alter how `ProgramQueue.spreading` is incremented or decremented, thereby changing when frame-batching is active.

## Contracts & pitfalls
- `ProgramQueue.run` returns a Promise that resolves or rejects based on the execution of the provided `link` function.
- The execution of links within `ProgramQueue.work` is strictly governed by the `ENOUGH` constant (8ms) per frame cycle.
- Calling `ProgramQueue.end()` when `ProgramQueue.spreading` is 0 will trigger immediate execution of any remaining waiting links.
- The static state (`spreading`, `running`, `waiting`) must be managed correctly across asynchronous calls to prevent race conditions, especially when mixing immediate and batched execution.

## Configuration
No configuration.
