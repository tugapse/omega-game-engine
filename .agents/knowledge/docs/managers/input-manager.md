# InputManager (`src/managers/input-manager.ts`)

This file is responsible for setting up and managing all user input event listeners (keyboard, mouse, touch, window focus) on the canvas and document, updating the global `Keybord` and `Mouse` state objects.

## Look here to
- How to prevent the browser's default context menu when right-clicking on the canvas?
- Where to update the `Mouse` state when the mouse moves over the canvas?
- How to ensure the engine state reflects when the browser window loses focus?
- How to modify the logic for registering a key press versus a key down event?

## Not here
- The core logic for processing the input events once they are captured (handled by the `Engine` instance).
- The definitions or state management of the `Keybord` or `Mouse` objects themselves (they are imported from `../core`).
- The definition of the `Engine` class structure (see [engine.md](/engine.md)).

## How it works
### Initialization Flow
1. The `InputManager` is instantiated with an `Engine` and an `HTMLCanvasElement`.
2. `initialize()` is called, setting `canvas.tabIndex = 0`.
3. Event listeners are attached to the `canvas` for contextmenu, keydown, keyup, mousemove, mousedown, mouseup, mouseleave, focus, blur, and wheel.
4. Global listeners are attached to `document` (visibilitychange) and `window` (focus, blur).

### Keyboard Input Flow
1. `onEngineKeyDown` fires: If the key is not already in `Keybord.keyDown`, `Keybord.keyPress` is set to true; then `Keybord.keyDown` is set to true for the current key.
2. `onEngineKeyUp` fires: If the key is currently in `Keybord.keyDown`, `Keybord.keyUp` is set to true; then `Keybord.keyDown` is set to false.

### Mouse Movement Flow
1. `onEngineMouseMove` fires: The canvas bounding rectangle is retrieved. `Mouse.mousePosition.x/y` are updated relative to the canvas, and `Mouse.mouseMovement.x/y` are set using `event.movementX/Y`.

### Mouse Button State Flow
1. `onEngineMouseDown` fires: If `this.engine.isFocused` is true, `event.preventDefault()` is called, and `Mouse.mouseButtonDown` is set for the pressed button.
2. `onEngineMouseUp` fires: `Mouse.mouseButtonDown` is set to false for the released button.
3. `onEngineMouseLeave` fires: All entries in `Mouse.mouseButtonDown` are iterated, and any true states are reset to false.

### Focus/Visibility Flow
1. `onEngineFocus` fires: `this.engine.isFocused` is set to true.
2. `onEngineBlur` fires: `this.engine.isFocused` is set to false.
3. `onEngineWindowFocus` fires: `this.engine.isWindowFocused` is set to true.
4. `onEngineWindowBlur` fires: `this.engine.isWindowFocused` is set to false.
5. `onEngineVisibilityChange` fires: `this.engine.isTabActive` is set based on `!document.hidden`.

## Changing it
### Modifying Mouse Position Calculation
1. Locate `onEngineMouseMove` in `src/managers/input-manager.ts`.
2. Adjust the calculation for `Mouse.mousePosition.x` and `Mouse.mousePosition.y` if the coordinate system needs to change (e.g., relative to viewport instead of canvas).
3. Verify that the `Mouse` state object structure in `../core` supports the new coordinate system.

### Changing Keyboard Event Handling
1. Modify `onEngineKeyDown` to change the condition for setting `Keybord.keyPress[key] = true` (e.g., only set it if a specific modifier key is held).
2. Ensure that the corresponding logic in `onEngineKeyUp` correctly mirrors the state change.

## Contracts & pitfalls
- `onEngineMouseDown` will only update `Mouse.mouseButtonDown` if `this.engine.isFocused` is true; otherwise, the event is not prevented.
- `onEngineMouseScroll` only updates `Mouse.wheelX/Y` if `this.engine.isFocused` is true.
- `onEngineKeyDown` relies on the assumption that `Keybord.keyDown` and `Keybord.keyPress` are initialized objects capable of holding boolean flags for all possible keys.
- `onEngineMouseLeave` iterates over `Mouse.mouseButtonDown` keys; if new button indices are added to `Mouse.mouseButtonDown`, this method must be updated to cover them.

## Configuration
No configuration.
