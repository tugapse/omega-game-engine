# InputManager (`src/managers/input-manager.ts`)

This file manages all user input events (keyboard, mouse, window focus) by attaching listeners to the canvas and document, translating raw events into state updates for the core engine and input structures.

## Look here to
- How to register a new canvas event listener for input handling
- Where to modify how keyboard state is tracked (`Keybord` object)
- How to update the engine's focus state based on canvas/window events
- How to capture mouse movement and scroll delta relative to the canvas

## Not here
- The definition or implementation of the `Engine` class ([engine.md](/engine.md)).
- The structure or logic of the `Keybord` or `Mouse` state objects.

## How it works
### Initializing Input Listeners
1. `InputManager` is instantiated with an `Engine` and an `HTMLCanvasElement`.
2. `initialize()` is called, setting `canvas.tabIndex = 0`.
3. Event listeners are attached to the `canvas` for contextmenu, keydown, keyup, mousemove, mousedown, mouseup, mouseleave, focus, blur, and wheel.
4. Global listeners are attached to `document` for visibilitychange and to `window` for focus/blur.

### Handling Keyboard Input
1. `onEngineKeyDown` captures a `KeyboardEvent`, setting the corresponding key to `true` in `Keybord.keyDown`.
2. `onEngineKeyUp` checks if the key was previously held down; if so, it sets `Keybord.keyUp` and `Keybord.keyPress` to `true`, and then sets `Keybord.keyDown` to `false`.

### Handling Mouse Movement and Clicks
1. `onEngineMouseMove` calculates the mouse position relative to the canvas boundaries and updates `Mouse.mousePosition` and `Mouse.mouseMovement`.
2. `onEngineMouseDown` sets the relevant button in `Mouse.mouseButtonDown` to `true`, but only if `this.engine.isFocused` is true (preventing default action otherwise).
3. `onEngineMouseUp` sets the corresponding button in `Mouse.mouseButtonDown` to `false`.
4. `onEngineMouseLeave` iterates over all buttons in `Mouse.mouseButtonDown` and sets them to `false`.

### Handling Window and Canvas Focus
1. `onEngineFocus` sets `this.engine.isFocused = true` when the canvas gains focus.
2. `onEngineBlur` sets `this.engine.isFocused = false` when the canvas loses focus.
3. `onEngineVisibilityChange` updates `this.engine.isTabActive` based on `document.hidden`.
4. `onEngineWindowFocus` sets `this.engine.isWindowFocused = true` when the window gains focus.
5. `onEngineWindowBlur` sets `this.engine.isWindowFocused = false` when the window loses focus.

## Changing it
### Modifying Mouse Position Calculation
1. Locate `onEngineMouseMove`.
2. Adjust the calculation of `Mouse.mousePosition.x` and `Mouse.mousePosition.y` if the coordinate system needs to change (e.g., if the canvas is scaled differently).

### Changing Event Listener Registration
1. Modify the `initialize()` method.
2. Add or remove specific event listeners (e.g., adding a listener for 'touchstart' or changing the handler function).

## Contracts & pitfalls
- The `InputManager` relies on the `Engine` object to correctly maintain its focus state (`isFocused`, `isTabActive`, `isWindowFocused`).
- `onEngineContextMenu` explicitly prevents default context menu behavior, which must be maintained if context menus are expected elsewhere.
- Mouse position updates in `onEngineMouseMove` assume the canvas element's bounding rectangle is the correct frame of reference.
- `onEngineKeyUp` logic depends on `Keybord.keyDown` being accurate immediately before the key up event fires.

## Configuration
No configuration.
