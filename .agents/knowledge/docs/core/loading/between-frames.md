# betweenFrames (`src/core/loading/between-frames.ts`)

This file provides a utility function, `betweenFrames`, that resolves after the browser's next rendering frame has been drawn.

## Look here to
- How to pause execution until after the next canvas frame is complete
- Implement timing logic that must respect browser rendering cycles
- Find the maximum wait time used for frame synchronization
- Determine the fallback behavior when `requestAnimationFrame` is unavailable

## Not here
- Logic for drawing or rendering on a canvas
- Definitions of the `requestAnimationFrame` function itself

## How it works
### Frame Synchronization Flow
1. `betweenFrames()` is called, returning a new Promise.
2. A `setTimeout` is set to execute `go` after `LONGEST` (250ms).
3. The code checks if `requestAnimationFrame` exists; if so, it calls `requestAnimationFrame(go)`.
4. If `requestAnimationFrame` is not available, `go()` is called immediately.
5. The `go` function checks the `waiting` flag; if true, it clears the timer and resolves the promise after a 0ms timeout, effectively yielding control to the next event loop tick.

## Changing it
### Adjusting Frame Wait Time
1. Modify the constant `LONGEST` at the top of the file to change the maximum wait time in milliseconds.
2. Ensure any calling code is aware of the new maximum latency.

## Contracts & pitfalls
- The function relies on the presence of `requestAnimationFrame` for optimal timing; if absent, it falls back to a timeout.
- The `waiting` flag ensures that if `go` is called multiple times before the timer fires, only the first call proceeds correctly.

## Configuration
No configuration.
