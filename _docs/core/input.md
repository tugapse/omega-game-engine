## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| Mouse, Keybord, GamepadManager | [src/core/input.ts](/src/core/input.ts) |

This component provides static classes for managing and tracking various forms of user input: mouse position, button states, keyboard key states, and gamepad status. It centralizes input state management, allowing different parts of the application to query the current state of user interaction without needing to pass input objects through every function call.

These classes serve as a low-level utility layer within the application architecture. They act as global state repositories for input events, which are typically polled by the main game loop or rendering system to determine game logic execution.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Mouse` | Class | Manages mouse input state, including position, movement deltas, and button presses. |
| `Mouse.mouseButtonDown` | Static Property | A map storing the boolean pressed state for each mouse button. |
| `Mouse.mouseClickPosition` | Static Property | Stores the coordinates of the mouse when a button was last pressed. |
| `Mouse.mousePosition` | Static Property | Stores the current viewport coordinates of the mouse cursor. |
| `Mouse.mouseMovement` | Static Property | Stores the change in mouse position since the last frame. |
| `Mouse.wheelX` | Static Property | Stores the horizontal scroll delta of the mouse wheel since the last frame. |
| `Mouse.wheelY` | Static Property | Stores the vertical scroll delta of the mouse wheel since the last frame. |
| `Mouse.getMousePosition()` | Method | Returns a copy of the current mouse position coordinates. |
| `Mouse.getMouseMovement()` | Method | Returns a copy of the mouse movement delta since the last frame. |
| `Mouse.isMouseButtonDown(button: number)` | Method | Checks if a specific mouse button is currently held down. |
| `Mouse.getMouseWheelDelta()` | Method | Returns an object containing the current mouse wheel scroll deltas. |
| `Keybord` | Class | Manages keyboard input state, tracking keys that are currently held, pressed this frame, or released this frame. |
| `Keybord.keyDown` | Static Property | A map storing which keys are currently held down. |
| `Keybord.keyUp` | Static Property | A map storing keys that were released in the last frame. |
| `Keybord.keyPress` | Static Property | A map storing keys that were pressed in the last frame. |
| `Keybord.isKeyDown(key: string)` | Method | Checks if a specified key is currently held down. |
| `Keybord.isKeyPressed(key: string)` | Method | Checks if a specified key was pressed down in the current frame. |
| `Keybord.isKeyReleased(key: string)` | Method | Checks if a specified key was released in the current frame. |
| `GamepadManager` | Class | Manages the state and retrieval of connected gamepads. |
| `GamepadManager.gamepads` | Static Property | Returns an array containing all detected Gamepad objects. |
| `GamepadManager.update()` | Method | Fetches the current list of connected gamepads from the browser's gamepad API. |
| `cleanLastFrame()` | Function | Resets frame-specific input states (movement deltas, key up/press maps) to zero or empty. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The classes maintain internal static state variables to track input events. Methods like `getMousePosition()` return copies of the internal state to enforce immutability for consumers. `cleanLastFrame()` is responsible for resetting transient state variables (like movement deltas and one-shot key events) at the beginning of a new frame cycle.
- **Side Effects:** The `GamepadManager.update()` method interacts with the browser's global `navigator.getGamepads()` API, which constitutes an external environment call. The `cleanLastFrame()` function mutates the static state of `Mouse` and `Keybord`.
- **Error Handling:** No explicit exception handling is implemented within the provided code structure.

## 4. Dependencies & Configuration
**Environment & Configuration:**
- None

**Module Dependencies:**
- **Standard/External:** `navigator` (Browser API)
- **Internal:** None