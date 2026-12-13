# Pointer (`src/core/pointer.ts`)

This file manages the state and event dispatching for all active input pointers (mouse, touch, pen) across the canvas, providing historical position data for gesture analysis.

## Look here to
- How do I register a listener for when a pointer starts down on the canvas?
- Where is the current state of all active pointers stored?
- How can I calculate the velocity of a pointer over a specific time window?
- What is the default time window used for history tracking?

## Not here
- The primary entry point for input events is handled by the InputManager ([engine.md](/engine.md)).
- The definition of a pointer sample is provided by the `PointerSample` interface.

## How it works
### Pointer Down Event Flow
1. An external source calls `Pointer._down(id, type, x, y, time)`.
2. A new `PointerState` is created, initialized with the current position and a history containing only the initial sample.
3. The state is added to `Pointer.active` map under its `id`.
4. All registered `downListeners` are invoked with the new `PointerState`.

### Pointer Move Event Flow
1. An external source calls `Pointer._move(id, x, y, time)`.
2. The corresponding `PointerState` is retrieved from `Pointer.active`.
3. The state's `x` and `y` are updated to the new coordinates.
4. A new `PointerSample` is pushed onto the state's `history`.
5. Old samples are removed from the beginning of `history` if the oldest sample is older than `Pointer.historyMs`.
6. All registered `moveListeners` are invoked with the updated `PointerState`.

### Pointer Up Event Flow
1. An external source calls `Pointer._up(id, x, y, time)`.
2. `Pointer._move(id, x, y, time)` is called first to ensure the final position is recorded.
3. The pointer's state is removed from `Pointer.active`.
4. All registered `upListeners` are invoked with the final `PointerState`.

## Changing it
### Adjusting History Retention Time
1. Modify the static `Pointer.historyMs` property in `src/core/pointer.ts` to change the maximum duration for samples kept in `PointerState.history`.
2. If this change affects gesture detection logic elsewhere, review how `Pointer.velocity` uses the history length.

### Modifying Velocity Calculation Window
1. Change the default `windowMs` parameter in `Pointer.velocity` or modify the logic within that function to alter the time frame used for speed calculation.

## Contracts & pitfalls
- `Pointer.active` stores pointers keyed by `id`; concurrent access must be managed externally if multiple threads interact with it.
- `Pointer.velocity` assumes Y increases downwards; coordinate system assumptions must be maintained when using this calculation.
- The `_move` function relies on `Pointer.historyMs` to prune old samples; if this constant is changed, the pruning logic must remain consistent.
- The `primary` getter returns the first value encountered in `Pointer.active.values()`, which is dependent on Map iteration order.

## Configuration
No configuration.
