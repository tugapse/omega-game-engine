# Pointer (`src/core/pointer.ts`)

This file manages the state, tracking, and event dispatching for all input pointers (mouse, touch, pen) across the canvas, including calculating movement history and velocity.

## Look here to
- Implement a custom input handler that needs to react to pointer down, move, or up events.
- Determine if the input is currently being intercepted by the UI layer (checking `overUi`).
- Calculate the speed and direction of a pointer movement over a specific time window.
- Integrate a custom `PointerRouter` to handle interface-level pointer events.

## Not here
- The core logic for receiving raw input events from the browser/OS is handled by the `InputManager` (implied dependency).
- The overall game loop execution flow is defined in `engine.ts` ([engine.md](/engine.md)).

## How it works
### Pointer Down Flow
1. An external system calls `Pointer._down(id, type, x, y, time)`.
2. A new `PointerState` is created and stored in `Pointer.active`.
3. `Pointer.router?.down(state)` is called to determine if the interface captures the event, setting `state.overUi`.
4. All registered `downListeners` are executed with the new `state`.

### Pointer Move Flow
1. An external system calls `Pointer._move(id, x, y, time)`.
2. The corresponding `PointerState` is retrieved from `Pointer.active`.
3. The state's position (`x`, `y`) and a new `PointerSample` are updated/pushed to `state.history`.
4. Old samples are pruned from `state.history` if they exceed `Pointer.historyMs`.
5. If `state.overUi` is true, `Pointer.router?.move(state)` is called.
6. All registered `moveListeners` are executed with the updated `state`.

### Pointer Up Flow
1. An external system calls `Pointer._up(id, x, y, time, cancelled)`.
2. `Pointer._move(id, x, y, time)` is called first to ensure the final position is recorded.
3. If `state.overUi` is true, `Pointer.router?.up(state, cancelled)` is called.
4. The pointer is removed from `Pointer.active`.
5. All registered `upListeners` are executed with the final `state`.

## Changing it
### Adjusting History Window
1. Modify the static property `Pointer.historyMs` to change the duration samples are kept.
2. If changing this affects gesture detection, update any consumer logic that relies on the history length.

### Modifying Velocity Calculation
1. Change the default `windowMs` argument in `Pointer.velocity` or the default value used internally.
2. If the calculation logic needs to change (e.g., how `first` is determined), modify the loop within `Pointer.velocity`.

## Contracts & pitfalls
- The `Pointer.active` map relies on unique `id`s being provided by the input source.
- The `Pointer.historyMs` static value dictates how long velocity calculations are valid; changing it affects the accuracy of `Pointer.velocity`.
- The `PointerRouter` contract must be honored: `down()` must return `true` if the interface captures the event, which dictates subsequent behavior in `_down`.
- Velocity calculation returns `{x: 0, y: 0}` if fewer than two samples exist or if the time delta (`dt`) is zero or negative.

## Configuration
No configuration.
