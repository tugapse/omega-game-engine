# Input State Management (`src/core/input.ts`)

This file provides static interfaces for querying the current state of mouse, keyboard, and gamepad inputs within the application.

## Look here to
- How do I check if a specific mouse button is currently held down?
- Where is the current mouse position relative to the viewport?
- How do I check if a key was pressed exactly once in the current frame?
- What function must be called at the start of every frame loop to reset input counters?
- How do I get the current list of connected gamepads?

## Not here
- Logic for handling the actual browser input events (e.g., `KeyboardEvent` processing).
- Detailed definitions of the `Gamepad` object structure.

## How it works
### Frame Initialization Flow
1. Call `InputFrame.clear()` to reset `Mouse.mouseMovement`, `Mouse.wheelX`, `Mouse.wheelY`, `Keybord.keyUp`, and `Keybord.keyPress` before processing new inputs for the frame.

### Querying Mouse State
1. Call `Mouse.getMousePosition()` to retrieve the current cursor coordinates.
2. Call `Mouse.getMouseMovement()` to get the delta since the last frame.
3. Call `Mouse.isMouseButtonDown(button)` to check the persistent state of a button.

### Querying Keyboard State
1. Call `Keybord.isKeyDown(key)` to check if a key is currently held down.
2. Call `Keybord.isKeyPressed(key)` to check for a single press event in the current frame.
3. Call `Keybord.isKeyReleased(key)` to check for a key release event in the current frame.

### Gamepad State Update Flow
1. Call `GamepadManager.update()` to query the browser's gamepad API and refresh the internal list.
2. Access the current gamepad array via `GamepadManager.gamepads`.

## Changing it
### Modifying Mouse Position Retrieval
1. Change the implementation of `Mouse.getMousePosition()` if the return value needs to be mutable or if a different coordinate system is required.
2. Ensure that any consumer relying on the returned object is aware that a copy is returned to prevent external state corruption.

### Altering Keyboard Event Routing
1. Modify the `Keybord.router` property to inject custom logic that intercepts keyboard events before they are processed by the game logic.
2. Ensure the injected router function returns a boolean indicating whether the event was consumed.

## Contracts & pitfalls
- `InputFrame.clear()` must be called exactly once per frame loop to ensure input deltas are accurate.
- `Mouse.getMousePosition()` returns a copy of `mousePosition`; external modification of the returned object will not affect internal state.
- Keyboard checks (`isKeyDown`, `isKeyPressed`, `isKeyReleased`) are case-insensitive due to internal conversion to lowercase keys.
- `Keybord.router` is optional (`null` by default); if set, it dictates initial event handling.

## Configuration
No configuration.
