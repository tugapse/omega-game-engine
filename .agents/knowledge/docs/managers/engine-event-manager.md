# EngineEventManager (`src/managers/engine-event-manager.ts`)

This class manages all input events (mouse, keyboard, gamepad, pointer) and engine state changes by attaching listeners to the canvas and global document/window objects.

## Look here to
- How to register custom pointer event handlers on the canvas
- Where to update the state of `Mouse` and `Keybord` objects during the engine update cycle
- How to prevent default browser actions like context menus or scrolling on the canvas
- How to track if the engine is currently focused via window/canvas events
- Where to read the canvas dimensions for accurate pointer coordinates

## Not here
- The definition of the `Engine` class itself ([engine.md](/engine.md)).
- The specific implementation details of `Mouse`, `Keybord`, `GamepadManager`, or `Pointer` objects.

## How it works
### Initialization Flow
1. `EngineEventManager` is constructed with an `Engine` instance and an `HTMLCanvasElement`.
2. `initialize()` is called, which sets `canvas.tabIndex = 0` and attaches numerous event listeners to `this.canvas` (e.g., `keydown`, `pointermove`) and global listeners to `document` and `window` (e.g., `visibilitychange`).

### Update Cycle Flow
1. `update()` is called, which resets movement and key state variables in `Mouse` and `Keybord` objects to zero/empty.
2. `GamepadManager.update()` is called to process gamepad input.

### Pointer Input Flow
1. `onPointerDown` captures the pointer ID on the canvas and calls `Pointer._down` with calculated canvas-relative coordinates.
2. `onPointerMove` checks if the pointer is active; if so, it iterates over coalesced events (if present) and calls `Pointer._move` for each, using canvas-relative coordinates.
3. `onPointerUp` calls `Pointer._up` using canvas-relative coordinates.

### Mouse Movement Flow
1. `onEngineMouseMove` calculates canvas-relative coordinates from `event.clientX/Y` and updates `Mouse.mousePosition`. It also sets `Mouse.mouseMovement.x/y` from `event.movementX/Y`.

## Changing it
### Modifying Pointer Event Handling
1. Modify the `onPointerDown`, `onPointerMove`, or `onPointerUp` methods to alter how `Pointer._down`, `Pointer._move`, or `Pointer._up` are called.
2. Ensure `this.canvas.setPointerCapture?.(event.pointerId)` is called in `onPointerDown` if pointer tracking needs to be maintained across interruptions.

### Changing Engine State Tracking
1. Modify `onEngineFocus` or `onEngineBlur` to change how `this.engine.isFocused` is set.
2. Modify `onEngineVisibilityChange` to alter the logic determining `this.engine.isTabActive` based on `document.hidden`.

## Contracts & pitfalls
- The `update()` method must be called every frame to reset `Mouse` and `Keybord` states correctly.
- `onEngineMouseMove` relies on `this.canvas.getBoundingClientRect()` being accurate; changes to canvas sizing logic elsewhere must be considered.
- `onEngineKeyDown`/`onEngineKeyUp` assumes that if `Keybord.keyDown[key]` is true on key up, the key was previously pressed down.
- Pointer events rely on `this.canvas.setPointerCapture` being available on the canvas element.

## Configuration
No configuration.
