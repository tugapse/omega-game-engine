# Mouse (`core/input.ts`)

This file provides static classes (`Mouse`, `Keybord`, `GamepadManager`) for tracking and querying real-time input states from the mouse, keyboard, and gamepads.

## Look here to
- read the current position and movement delta of the mouse cursor
- check if a specific mouse button (0, 1, or 2) is currently held down
- determine if a key was pressed or released in the last frame
- update the list of connected gamepads
- reset movement and key state between frames using `cleanLastFrame`

## Not here
- logic for processing or reacting to input events (this file only stores the state)
- definitions for the `Gamepad` type (it is assumed to be available globally)

## How it works
### Mouse State Retrieval
1. Call `Mouse.getMousePosition()` to retrieve a copy of the current cursor coordinates.
2. Call `Mouse.getMouseMovement()` to retrieve a copy of the movement delta since the last frame.
3. Call `Mouse.isMouseButtonDown(button)` to check the current held state of a button.
4. Call `Mouse.getMouseWheelDelta()` to retrieve the scroll deltas.

### Keyboard State Retrieval
1. Call `Keybord.isKeyDown(key)` to check if a key is currently held down (case-insensitive).
2. Call `Keybord.isKeyPressed(key)` to check if a key was pressed in the current frame (case-insensitive).
3. Call `Keybord.isKeyReleased(key)` to check if a key was released in the current frame (case-insensitive).

### Gamepad State Update
1. Call `GamepadManager.update()` to refresh the internal list of connected gamepads by calling `navigator.getGamepads()`.
2. Access the current list via `GamepadManager.gamepads`.

### Frame Cleanup
1. Call `cleanLastFrame()` to reset `Mouse.mouseMovement`, `Mouse.wheelX`, `Mouse.wheelY`, and clear `Keybord.keyUp` and `Keybord.keyPress` maps, preparing for the next frame.

## Changing it
### Modifying Mouse Position Tracking
1. Update the logic that calls methods to set `Mouse.mousePosition` or `Mouse.mouseMovement` to reflect new coordinate sources.
2. Ensure that any code reading mouse state calls `Mouse.getMousePosition()` or `Mouse.getMouseMovement()` to receive a copy and prevent external mutation.

### Changing Keyboard State Tracking
1. Modify the input listener logic (outside this file) that populates `Keybord.keyDown`, `Keybord.keyUp`, or `Keybord.keyPress`.
2. Ensure that any consumer of keyboard state uses the case-insensitive checking methods (`isKeyDown`, etc.).

## Contracts & pitfalls
- State is mutable: All static properties (`mouseButtonDown`, `mousePosition`, etc.) are global state shared across the application.
- Copying is enforced: `getMousePosition()` and `getMouseMovement()` return copies to prevent external code from modifying the internal state directly.
- Frame dependency: `Keybord.isKeyPressed` and `Keybord.isKeyReleased` rely on the state being correctly populated and `cleanLastFrame()` being called at the end of the frame loop.
- `GamepadManager.update()` must be called periodically to ensure `GamepadManager.gamepads` reflects current hardware state.

## Configuration
No configuration.
