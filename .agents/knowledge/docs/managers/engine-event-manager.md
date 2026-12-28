# EngineEventManager (`src/managers/engine-event-manager.ts`)

This file is responsible for setting up, managing, and dispatching all raw input events (mouse, keyboard, pointer, gamepad) from the HTML canvas and global document listeners into the engine's state.

## Look here to
- How to register or unregister all input event listeners on the canvas and document.
- Where to find the logic for calculating event coordinates relative to the canvas.
- How to reset transient input states like mouse movement or key presses for a new frame.
- What conditions prevent mouse button presses from being registered (e.g., UI overlay).

## Not here
- The core game loop or rendering logic: handled by the main engine instance ([engine.md](/engine.md)).
- The specific logic for how input events are consumed by game logic: handled by input managers like Mouse or Keyboard.

## How it works
### Initialization Flow
1. `EngineEventManager` is instantiated with an `Engine` and `HTMLCanvasElement`.
2. `initialize()` is called:
    a. The canvas is made focusable (`tabIndex = 0`).
    b. Numerous event listeners (e.g., `contextmenu`, `keydown`, `pointerdown`, `visibilitychange`) are attached to the `canvas`, `document`, and `window`.
    c. The canvas style is set to prevent browser scrolling/zooming (`touchAction = 'none'`).

### Input Update Flow
1. `update()` is called every frame.
2. Transient states in `Mouse`, `Keybord`, and `GamepadManager` are reset (e.g., `Mouse.mouseMovement.x = 0`, `Keybord.keyUp = {}`).
3. `GamepadManager.update()` is called to process gamepad state.

### Pointer Interaction Flow
1. `onPointerDown()` captures the pointer ID on the canvas and calls `Pointer._down()`.
2. `onPointerMove()` checks if the pointer is active; if so, it iterates through coalesced events and calls `Pointer._move()`. If not active, it calls `Pointer.router.hover()` for mouse events.
3. `onPointerUp()` calls `Pointer._up()`, passing a flag indicating if the event was a cancel.

### Mouse Event Flow
1. `onEngineMouseDown()` checks `engine.isFocused` and `Pointer.overUi`; if valid, it sets `Mouse.mouseButtonDown[event.button] = true`.
2. `onEngineMouseUp()` sets `Mouse.mouseButtonDown[event.button] = false`.
3. `onEngineMouseLeave()` iterates over `Mouse.mouseButtonDown` and sets all buttons to false.

## Changing it
### Modifying Pointer Event Handling
1. Modify `onPointerMove` to change how `Pointer.router.hover()` is called when the pointer is not active.
2. Ensure any changes to pointer state logic are reflected in the `Pointer` module's internal state management.

### Changing Input State Reset
1. Modify `update()` to include resetting other input managers or state variables besides those currently reset (e.g., adding a reset for `GamepadManager` state if necessary).

## Contracts & pitfalls
- The `EngineEventManager` relies on the `Engine` instance having a mutable `isFocused` property that accurately reflects canvas focus.
- `onEngineMouseDown` will skip registration if `Pointer.overUi` is true, meaning UI overlays take precedence over input capture.
- `onPointerMove` relies on `event.getCoalescedEvents()` for accurate swipe tracking; if this is unavailable, it falls back to processing only the single event.
- `onEngineKeyDown` prevents default browser scrolling/tab navigation if `Keybord.router?.(event)` returns true.

## Configuration
No configuration.
