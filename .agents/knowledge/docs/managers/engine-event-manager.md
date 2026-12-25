# EngineEventManager (`src/managers/engine-event-manager.ts`)

This file is responsible for initializing, managing, and dispatching all input events (mouse, keyboard, pointer, gamepad) captured from the HTML canvas and global document listeners to the game engine.

## Look here to
- How to hook into the canvas event listeners (e.g., `pointerdown`, `keydown`)?
- Where is the input state reset for the current frame?
- How to prevent the browser context menu when right-clicking on the canvas?
- How to ensure input events are processed correctly when the canvas loses focus?
- How to read pointer coordinates relative to the canvas boundaries?

## Not here
- The core game loop or rendering logic: handled by the main engine instance ([engine.md](/engine.md)).
- The definition of input types (Mouse, Keybord, GamepadManager, Pointer): these are imported from `../core`.

## How it works
### Initialization Flow
1. `EngineEventManager` is constructed with an `Engine` instance and an `HTMLCanvasElement`.
2. `initialize()` is called, which sets `canvas.tabIndex = 0`.
3. Various event listeners are attached to `this.canvas` (e.g., `pointerdown`, `keydown`, `mousemove`) and global listeners are attached to `document` and `window` (e.g., `visibilitychange`, `focus`).

### Pointer Event Flow
1. `onPointerDown` is triggered: `this.canvas.setPointerCapture` is called, and `Pointer._down` is invoked with calculated canvas coordinates.
2. `onPointerMove` is triggered: If the pointer is active, it checks for coalesced events; otherwise, it checks if `Pointer.router` exists to call `hover()` if the type is 'mouse'. `Pointer._move` is called for each event.
3. `onPointerUp` is triggered: `Pointer._up` is invoked, noting if the event was a cancel.

### Input State Update Flow
1. `update()` is called: Transient input states are reset (e.g., `Mouse.mouseMovement.x = 0`, `Keybord.keyUp = {}`).
2. `GamepadManager.update()` is called to refresh gamepad states.

### Keyboard Event Flow
1. `onEngineKeyDown` is triggered: If `Keybord.router?.(event)` returns true, `event.preventDefault()` is called and the function returns. Otherwise, `Keybord.keyPress[key]` is set to true only if it wasn't already down, and `Keybord.keyDown[key]` is set to true.
2. `onEngineKeyUp` is triggered: If `Keybord.keyDown[key]` is true, `Keybord.keyUp[key]` is set to true, and `Keybord.keyDown[key]` is set to false.

## Changing it
### Modifying Pointer Event Handling
1. Modify `onPointerMove` to change the condition under which `Pointer.router.hover()` is called (e.g., changing the check for `Pointer.active.has(event.pointerId)`).
2. If changing how coalesced events are handled, ensure the loop structure in `onPointerMove` correctly iterates over `event.getCoalescedEvents?.()`.

### Adjusting Input State Reset
1. Modify `update()` to include new input state variables (e.g., `NewInput.state = 0`).
2. Ensure the corresponding input manager (e.g., `Mouse`, `Keybord`) has the necessary structure to receive the reset value.

## Contracts & pitfalls
- `onEngineMouseDown` checks `this.engine.isFocused` before preventing default, meaning input is blocked if the engine is not focused.
- `onEngineMouseScroll` relies on `this.engine.isFocused` to allow `Mouse.wheelY/X` to be updated; otherwise, the router handles it.
- `onEngineMouseMove` uses `Math.max(..., 0)` to clamp coordinates to the canvas boundaries.
- `onEngineKeyDown` relies on `Keybord.router?.(event)` to determine if the event should be consumed by the browser/OS.

## Configuration
No configuration.
