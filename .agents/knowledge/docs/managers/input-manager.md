# InputManager (`src/managers/input-manager.ts`)

This file is responsible for setting up and managing all user input listeners (keyboard, mouse, touch, window focus) on the canvas and document, updating the global `Keybord` and `Mouse` state objects.

## Look here to
- How to hook up a custom event listener to the canvas or document?
- Where is the logic to prevent the browser's default context menu?
- How to update `Keybord` state when a key is pressed or released?
- How to track mouse position and movement delta relative to the canvas?
- What controls the engine's focused state based on canvas focus?

## Not here
- The definition of the `Engine` class or its `isFocused` property ([engine.md](/engine.md)).
- The structure or state of the `Keybord` or `Mouse` objects (they are imported/used directly).

## How it works
### Initialization Flow
1. The `InputManager` is constructed with an `Engine` instance and an `HTMLCanvasElement`.
2. `initialize()` is called, which sets `canvas.tabIndex = 0`.
3. Event listeners are attached to `this.canvas` for contextmenu, keydown, keyup, mousemove, mousedown, mouseup, mouseleave, focus, blur, and wheel.
4. Global listeners are attached to `document` (visibilitychange) and `window` (focus, blur).

### Keyboard Input Flow
1. `onEngineKeyDown` is triggered: It sets `Keybord.keyDown[key]` to `true`.
2. `onEngineKeyUp` is triggered: If `Keybord.keyDown[key]` was true, it sets `Keybord.keyUp[key]` and `Keybord.keyPress[key]` to `true`, and then sets `Keybord.keyDown[key]` to `false`.

### Mouse Movement Flow
1. `onEngineMouseMove` is triggered: It calculates the mouse position relative to the canvas bounds and updates `Mouse.mousePosition.x/y` and `Mouse.mouseMovement.x/y`.

### Mouse Button State Flow
1. `onEngineMouseDown` is triggered: If `this.engine.isFocused` is true, it prevents default behavior and sets `Mouse.mouseButtonDown[button]` to `true`.
2. `onEngineMouseUp` is triggered: It sets `Mouse.mouseButtonDown[button]` to `false`.
3. `onEngineMouseLeave` is triggered: It iterates over all buttons and resets any active `Mouse.mouseButtonDown` state to `false`.

### Focus/Visibility Flow
1. Canvas focus events (`onEngineFocus`/`onEngineBlur`) directly set `this.engine.isFocused` to `true`/`false`.
2. Window focus events (`onEngineWindowFocus`/`onEngineWindowBlur`) directly set `this.engine.isWindowFocused` to `true`/`false`.
3. Document visibility change (`onEngineVisibilityChange`) sets `this.engine.isTabActive` based on `document.hidden`.

## Changing it
### Modifying Mouse Position Calculation
1. Modify `onEngineMouseMove` to change how `canvasRect` is retrieved or how `event.clientX/Y` are mapped to `Mouse.mousePosition`.
2. Ensure the `Mouse` state object is correctly structured to accept the new coordinate system.

### Changing Keyboard State Update Logic
1. Modify `onEngineKeyUp` to alter the conditions under which `Keybord.keyUp` and `Keybord.keyPress` are set, potentially adding checks against `this.engine.isFocused`.

## Contracts & pitfalls
- `onEngineMouseDown` requires `this.engine.isFocused` to be true to prevent default behavior; if this check is removed, default browser actions may occur.
- `onEngineMouseScroll` only updates `Mouse` state if `this.engine.isFocused` is true.
- `onEngineKeyUp` relies on the state set by `onEngineKeyDown` to correctly update `Keybord.keyUp` and `Keybord.keyPress`.
- `onEngineMouseLeave` is responsible for clearing all button states; if this is bypassed, buttons might remain "down" after leaving the canvas.

## Configuration
No configuration.
