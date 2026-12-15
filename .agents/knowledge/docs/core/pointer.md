# Pointer (`src/core/pointer.ts`)

This file manages the state, tracking, and event dispatching for all input sources (mouse, touch, pen) interacting with the canvas.

## Look here to
- How to register a callback for when a pointer starts touching the canvas (`onDown`).
- Where to find the current primary pointer state across all active inputs (`primary`).
- How to calculate the speed and direction of a pointer movement over a specific time window (`velocity`).
- What internal methods (`_down`, `_move`, `_up`) the `InputManager` uses to feed pointer data.

## Not here
- The overall engine loop or event processing pipeline: handled by `engine.ts` ([engine.md](/engine.md)).
- The specific implementation of the `InputManager` that calls these methods.

## How it works
### Pointer Down Event Flow
1. An external system calls `Pointer._down(id, type, x, y, time)`.
2. A new `PointerState` is created and stored in `Pointer.active` map under the provided `id`.
3. All registered listeners in `Pointer.downListeners` are executed with the new state.

### Pointer Move Event Flow
1. An external system calls `Pointer._move(id, x, y, time)`.
2. The corresponding `PointerState` is retrieved from `Pointer.active`.
3. The state's `x`, `y`, and a new `PointerSample` are updated/pushed to `state.history`.
4. Old samples are pruned from `state.history` if they exceed the `Pointer.historyMs` threshold.
5. All registered listeners in `Pointer.moveListeners` are executed with the updated state.

### Pointer Up Event Flow
1. An external system calls `Pointer._up(id, x, y, time)`.
2. `Pointer._move` is called first to record the final position.
3. The pointer is removed from `Pointer.active`.
4. All registered listeners in `Pointer.upListeners` are executed with the final state.

## Changing it
### Adjusting History Retention Time
1. Modify the static property `Pointer.historyMs` to change how long position samples are kept.
2. If changing this affects gesture detection logic elsewhere, update documentation in consuming components.

### Modifying Velocity Calculation Window
1. Change the default `windowMs` parameter in `Pointer.velocity` or modify its default value if needed.
2. Ensure any calling code that relies on the default 100ms window is aware of the change.

## Contracts & pitfalls
- `Pointer.active` uses pointer `id` as the key; IDs must be unique across all concurrent inputs.
- The `PointerState.history` array is ordered oldest-to-newest; modifications must respect this order for correct velocity calculation.
- `velocity` returns `{x: 0, y: 0}` if fewer than two samples exist or if the time delta is zero or negative.
- `_up` internally calls `_move`, meaning the final position is recorded before the pointer is removed from `active`.

## Configuration
No configuration.
