## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **InputManager** | [src/managers/input-manager.ts](/src/managers/input-manager.ts) |

This component is responsible for capturing and translating raw input events from the user interface—such as keyboard presses, mouse movements, and wheel scrolling—into a standardized format consumable by the application's core logic. Its primary responsibility is to act as a central listener for all input sources, ensuring that user interactions are reliably registered and processed by the engine.

The `InputManager` serves as a crucial service layer within the application architecture. It bridges the gap between the browser's DOM event system and the internal state management of the application, specifically interacting with the [Engine](/src/engine.ts) to determine focus state and updating global input state objects like [Keybord](/src/core.ts) and [Mouse](/src/core.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `InputManager` | Class | Manages the initialization and listening of all input events for the application canvas and window. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component initializes by attaching numerous event listeners to the `HTMLCanvasElement` and the global `document`/`window` objects. Event handlers translate raw DOM events (e.g., `keydown`, `mousemove`, `wheel`) into state changes within the `Keybord` and `Mouse` structures. For instance, `onEngineKeyDown` sets boolean flags in `Keybord.keyDown`, while `onEngineMouseMove` updates `Mouse.mousePosition` based on canvas coordinates.
- **Side Effects:** Mutates external/global state by directly modifying properties on the `Mouse` and `Keybord` objects, and by setting boolean flags (`isFocused`, `isTabActive`, `isWindowFocused`) on the injected `Engine` instance. It also prevents default browser actions (e.g., context menu, scrolling) when necessary.
- **Error Handling:** No explicit exception handling is implemented; event handlers rely on the browser's event system for basic error containment.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `HTMLCanvasElement`, `MouseEvent`, `KeyboardEvent`, `WheelEvent`, `document`, `window`.
- **Internal:** [Engine](/src/engine.ts), [Keybord](/src/core.ts), [Mouse](/src/core.ts).