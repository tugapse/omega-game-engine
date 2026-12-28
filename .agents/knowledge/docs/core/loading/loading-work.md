# LoadingWork (`core/loading/loading-work.ts`)

This file provides a static counter mechanism to track ongoing asynchronous loading operations, such as files, textures, or shaders, within the engine.

## Look here to
- How do I track a specific asynchronous operation's progress?
- Where can I check the total number of operations currently in flight?
- How can I increment a counter for partial loading steps?
- What is the current state of all loading operations (started vs. done)?

## Not here
- The primary engine loop or initialization sequence: see [engine.md](/engine.md).

## How it works
### Tracking a Promise
1. Call `LoadingWork.track(work)` where `work` is a `Promise<T>`.
2. `LoadingWork.started` is incremented immediately.
3. A callback is attached to the promise's resolution (`.then(end, end)`), which calls `end` upon success or failure.
4. The `end` function increments `LoadingWork.done`.
5. The original `work` promise is returned.

### Tracking Partial Steps
1. Call `LoadingWork.goesOn()` when a resource is not yet complete and needs to be processed in a subsequent frame.
2. This increments `LoadingWork.steps`, which is exposed via the `unfinished` getter.

## Changing it
### Modifying the tracking mechanism
1. Change the logic inside `LoadingWork.track` to alter how `started` or `done` are updated when a promise resolves.
2. Update the `LoadingWork.track` implementation if the promise resolution logic needs to change (e.g., handling specific error types differently).

## Contracts & pitfalls
- `LoadingWork.started` and `LoadingWork.done` are static and global counters; concurrent access should be managed externally if strict transactional integrity is required, though the current implementation relies on standard JS promise resolution order.
- `LoadingWork.steps` is only incremented via `goesOn()` and is not automatically decremented when the associated promise resolves.
- `LoadingWork.pending` relies on the assumption that every call to `track` will eventually result in a resolution or rejection that calls the internal `end` function.

## Configuration
No configuration.
