# Input State Management (`src/core/input.ts`)

This file provides static interfaces for querying the current state of mouse, keyboard, and gamepad inputs within the application.

## Look here to
- How do I check if a specific mouse button is currently held down?
- Where is the current mouse position and movement delta stored?
- How should I reset input state variables between frames?
- How do I check if a key was pressed exactly once in the current frame?
- What is the mechanism for updating the list of connected gamepads?

## Not here
- Logic for processing or reacting to input events (e.g., game logic).
- Detailed definitions of the `Gamepad` interface (it is assumed to be available globally).

## How it works
### Mouse Input Flow
1. State is tracked internally in `Mouse.mouseButtonDown`, `Mouse.mousePosition`, `Mouse.mouseMovement`, `Mouse.wheelX`, and `Mouse.wheelY`.
2. `getMousePosition()` returns a copy of `Mouse.mousePosition`.
3. `getMouseMovement()` returns a copy of `Mouse.mouseMovement`.
4. `isMouseButtonDown(button)` checks the `Mouse.mouseButtonDown` map for the specified button index.
5. `getMouseWheelDelta()` returns a copy of the wheel deltas.

### Keyboard Input Flow
1. State is tracked across three maps: `Keybord.keyDown` (currently held), `Keybord.keyUp` (released this frame), and `Keybord.keyPress` (pressed this frame).
2. `isKeyDown(key)` checks `Keybord.keyDown` for the lowercased key.
3. `isKeyPressed(key)` checks `Keybord.keyPress` for the lowercased key.
4. `isKeyReleased(key)` checks `Keybord.keyUp` for the lowercased key.

### Frame State Reset Flow
1. `InputFrame.clear()` is the entry point for frame cleanup.
2. It resets `Mouse.mouseMovement` and `Mouse.wheelX`/`Mouse.wheelY` to zero.
3. It clears `Keybord.keyUp` and `Keybord.keyPress` maps to prepare for the next frame's state capture.

### Gamepad Update Flow
1. `GamepadManager.update()` is the entry point for gamepad synchronization.
2. It calls `navigator.getGamepads()` to fetch the current list of connected gamepads.
3. The result is stored in the private `_gamepads` array, accessible via `GamepadManager.gamepads`.

## Changing it
### Modifying Mouse Position Retrieval
1. Change the implementation of `Mouse.getMousePosition()` if the returned coordinates need transformation (e.g., scaling).
2. Ensure any code consuming this method is prepared to handle the returned object being a copy.

### Changing Keyboard State Tracking
1. Modify the logic within the event listeners (external to this file) that populate `Keybord.keyDown`, `Keybord.keyUp`, and `Keybord.keyPress`.
2. If the definition of "pressed" needs to change (e.g., distinguishing between keydown and keyup events), update the logic that populates `Keybord.keyPress`.

## Contracts & pitfalls
- `InputFrame.clear()` must be called exactly once per frame loop to ensure input state is correctly reset.
- `Mouse.getMousePosition()` and `Mouse.getMouseMovement()` return copies; external modification of the returned object will not affect the internal state.
- `Keybord.isKeyDown()` is case-insensitive; input keys must be provided in a format that matches the internal lowercasing logic.
- `Keybord.router` is a callback that must be set externally; if it remains `null`, keyboard routing functionality is disabled.

## Configuration
No configuration.
