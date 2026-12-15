# Input State Management (`src/core/input.ts`)

This file provides static interfaces for querying the current state of mouse, keyboard, and gamepad inputs within the application.

## Look here to
- How do I check if the left mouse button is currently held down?
- Where is the current mouse cursor position stored for rendering?
- What function must I call at the start of every frame to reset input deltas?
- How do I retrieve the list of connected gamepads?
- How do I check if a specific key was pressed exactly in the last frame?

## Not here
- Gamepad structure details: The `Gamepad` type is assumed to be available in the environment.
- Specific button mappings: Button codes (0, 1, 2) are used internally for mouse buttons.

## How it works
### Frame Initialization Flow
1. Call `cleanLastFrame()` to reset `Mouse.mouseMovement`, `Mouse.wheelX`, `Mouse.wheelY`, and clear `Keybord.keyUp` and `Keybord.keyPress`.
2. Input state is updated externally (not shown here) to populate `Mouse.mousePosition`, `Mouse.mouseButtonDown`, `Keybord.keyDown`, etc.
3. During processing, read state via static getters like `Mouse.getMousePosition()` or `Keybord.isKeyDown('w')`.

### Gamepad State Update Flow
1. Call `GamepadManager.update()` to query `navigator.getGamepads()` and refresh the internal `_gamepads` array.
2. Access the current list via `GamepadManager.gamepads`.

## Changing it
### Modifying Mouse Position Retrieval
1. If the returned position needs modification, update the implementation of `Mouse.getMousePosition()` to return a modified copy.
2. Ensure any external code relying on the returned copy respects the immutability contract.

### Changing Keyboard State Logic
1. To change how key state is tracked, modify the initialization or update logic that populates `Keybord.keyDown`, `Keybord.keyUp`, or `Keybord.keyPress`.
2. Update any calling code that relies on the case-insensitive lookup in `Keybord.isKeyDown(key)`.

## Contracts & pitfalls
- `cleanLastFrame()` must be called exactly once per frame loop to ensure delta values are correct.
- `Mouse.getMousePosition()` returns a copy; external modification of the returned object will not affect the internal state.
- `Keybord.isKeyDown(key)` performs a case-insensitive check against the stored keys.
- `GamepadManager.update()` must be called before reading `GamepadManager.gamepads` to ensure data freshness.

## Configuration
No configuration.
