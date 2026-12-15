# EngineEventManager (`src/managers/engine-event-manager.ts`)

This file is responsible for initializing and managing all input event listeners—mouse, keyboard, pointer, and gamepad—by binding them to the HTMLCanvasElement and the global document/window.

## Look here to
- How do I ensure the canvas correctly captures pointer events without browser interference?
- Where is the logic to update input states (Mouse, Keybord, GamepadManager) for the current frame?
- How can I modify the behavior when the canvas loses or gains focus?
- Where is the input mapping for keyboard key presses and releases?
- How is the engine's focus state (`isFocused`) updated based on canvas events?

## Not here
- The core game loop or rendering logic: handled by the main engine instance ([engine.md](/engine.md)).
- The specific definitions or state management of input types (Mouse, Keybord, Pointer): these are imported from "../core".
- The logic for processing the collected input events: this manager only collects and updates state.

## How it works
### Initialization Flow
1. `EngineEventManager` is instantiated with an `Engine` instance and an `HTMLCanvasElement`.
2. `initialize()` is called, which sets `canvas.tabIndex = 0`.
3. Event listeners are attached to `this.canvas` for contextmenu, keydown, keyup, mousemove, mousedown, mouseup, mouseleave, focus, blur, wheel, pointerdown, pointermove, pointerup, and pointercancel.
4. Global listeners are attached to `document` (visibilitychange) and `window` (focus, blur).

### Pointer Input Flow
1. `onPointerDown` is triggered, which calls `this.canvas.setPointerCapture` and then calls `Pointer._down` with coordinates derived from `pointerXY`.
2. `onPointerMove` checks if the pointer is active via `Pointer.active.has(event.pointerId)`. If active, it iterates over coalesced events (or the single event) and calls `Pointer._move` with canvas-relative coordinates.
3. `onPointerUp` calls `Pointer._up` with canvas-relative coordinates.

### Frame Update Flow
1. `update()` is called, which resets transient input states: `Mouse.mouseMovement.x/y`, `Mouse.wheelX/Y`, and clears `Keybord.keyUp` and `Keybord.keyPress`.
2. `GamepadManager.update()` is called to refresh gamepad states.

### Window Focus Flow
1. `onEngineWindowFocus` sets `this.engine.isWindowFocused = true` upon window focus.
2. `onEngineWindowBlur` sets `this.engine.isWindowFocused = false` upon window blur.

## Changing it
### Modifying Pointer Event Handling
1. Change the logic inside `onPointerMove` if coalesced events need different processing.
2. If pointer capture needs to be conditional, modify the logic within `onPointerDown`.
3. If the coordinate calculation needs adjustment, modify the `pointerXY` private method.

### Changing Input State Reset Behavior
1. Modify `update()` to reset different input states (e.g., adding a reset for a new input type).
2. If gamepad state needs to be handled differently, modify the call to `GamepadManager.update()`.

## Contracts & pitfalls
- The `Engine` instance passed in must be valid and accessible for setting `isFocused`, `isTabActive`, and `isWindowFocused`.
- `Pointer._down`, `Pointer._move`, and `Pointer._up` rely on the external `Pointer` module being correctly implemented and accessible.
- `onEngineMouseMove` relies on `this.canvas.getBoundingClientRect()` being accurate relative to the viewport for correct coordinate mapping.
- The `onEngineKeyUp` logic assumes that if a key is pressed (`keyDown` is true), releasing it should update both `keyUp` and `keyPress` states.
- `onEngineMouseLeave` iterates over all keys in `Mouse.mouseButtonDown`; ensure this structure is maintained if new buttons are added.

## Configuration
No configuration.
