# Input (`src/input/input-system.ts`)

This file provides a static, unified facade (`Input`) for abstracting all physical input sources—keyboard, mouse, Gamepad API, and Switch WebHID—into logical, slot-aware actions for the Omega Engine.

## Look here to
- How to configure the maximum number of player slots or change the default keyboard slot?
- Where to find the current state of all connected controllers and their grip modes?
- How to load or serialize the entire set of action maps from a configuration object?
- What is the correct sequence to call to process input for a single game loop frame?
- How to check if a specific action is currently pressed or held down for a specific player slot?

## Not here
- The specific logic for evaluating button, axis, or vector bindings: handled by `./input-action-evaluator`.
- The definition of input action types or configuration structures: defined in `./input-actions-types`.
- The low-level management of controller connections (pairing/reconnecting): handled by `SwitchControllerManager` in `./switch-controller-manager`.

## How it works
### Initialization and Configuration
1. Accessing `Input.controllers` lazily initializes `SwitchControllerManager` with default options.
2. `Input.configureControllers(options)` allows replacing the manager, which triggers resizing of existing action runtime buffers to match the new slot count.
3. `Input.loadMap(config)` parses an `InputMapConfig`, clears existing maps, sets the `_keyboardSlot`, updates the default JoyCon mode, and defines all maps using `Input.defineMap`.

### Frame Update Flow
1. `Input.update()` calls `controllers.update()` to refresh physical device states.
2. It iterates over all enabled maps (`map.enabled`).
3. For each action within an enabled map, it iterates through all available slots (`slot = 0` to `slotCount - 1`).
4. It retrieves the `controllerState` for the current slot.
5. Based on `def.type`, it calls the appropriate evaluator (`evaluateButtonBindings`, `evaluateAxisBindings`, or `evaluateVector2Bindings`) to determine the action's current state for that slot, updating the runtime state (`rt.down`, `rt.pressed`, etc.).
6. `Input.endFrame()` must be called after `Input.update()` to clear transient per-frame flags.

### Retrieving Action State
1. To check if an action is held: `Input.isActionDown(name, slot)` finds the action and returns the `down` state of the corresponding slot runtime.
2. To check for a single-frame press: `Input.isActionPressed(name, slot)` returns the `pressed` state.
3. To get a 2D movement vector: `Input.getVector2(name, slot)` returns the `StickAxes` state, falling back to `ZERO_VEC2` if the action is not found or the slot is invalid.

## Changing it
### Modifying Input Binding Logic
1. Modify the evaluation logic by changing the implementation within `./input-action-evaluator`.
2. Ensure that any changes to binding evaluation are compatible with the expected `SlotButtonRuntime`, `ActionRuntime`, and `StickAxes` structures used in `Input.update()`.

### Changing Default Slot Behavior
1. To change the default slot for keyboard/mouse input, modify `Input.setKeyboardSlot(slotIndex)`.
2. If this change affects how actions are resolved, ensure that `findActiveAction` correctly handles the `_keyboardSlot` parameter passed to evaluators.

### Implementing a New Input Type
1. Define the new input type in `./input-actions-types`.
2. Add a new conditional branch within `Input.update()` to handle the evaluation of the new type, calling the appropriate evaluator from `./input-action-evaluator`.
3. Update `Input.findActiveAction` if the new type requires different resolution logic.

## Contracts & pitfalls
- The `Input.update()` loop relies on `controllers.update()` being called first to ensure controller states are fresh.
- `Input.endFrame()` must be called immediately after `Input.update()` to prevent stale press/release flags from persisting across frames.
- When querying state via `isActionPressed` or `isActionReleased`, the slot index must be valid (0 to `slotCount - 1`), otherwise `false` is returned.
- `findActiveAction` resolves actions first by checking for map-qualified names (e.g., 'map/action') and then by iterating through all enabled maps if no map name is present.
- `Input.getVector2` returns `ZERO_VEC2` if the action is not found or the slot is out of bounds, which should be treated as a neutral input state.

## Configuration
No configuration.
