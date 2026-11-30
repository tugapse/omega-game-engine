## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **EngineEventManager** | [src/managers/engine-event-manager.ts](/src/managers/engine-event-manager.ts) |

This component is responsible for centralizing and managing all input events originating from the user interface, such as mouse movements, keyboard presses, pointer interactions, and window focus changes. Its primary responsibility is to capture these raw browser events and translate them into structured, engine-consumable state updates that other parts of the application can react to.

It acts as a crucial input controller service within the application architecture. It interfaces directly with the browser's DOM events on the `HTMLCanvasElement` and the global `window` object, feeding the resulting state changes into the `Engine` instance and the state managers like [Mouse](/src/core/mouse.ts) and [Keybord](/src/core/keyboard.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `EngineEventManager` | Class | Manages the initialization and processing of all input events for the game engine. |
| `initialize()` | Method | Sets up all necessary event listeners on the canvas and document/window objects. |
| `update()` | Method | Resets transient input states (like movement deltas and key states) and updates dependent managers like [GamepadManager](/src/core/gamepad-manager.ts). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class maintains various event handlers (e.g., `onEngineKeyDown`, `onPointerMove`) that capture browser events. These handlers then update global state objects (e.g., `Mouse.mousePosition`, `Keybord.keyDown`) or call methods on dependent managers. The `update()` method performs a periodic state reset for transient inputs.
- **Side Effects:** The code heavily mutates external/global state by directly modifying properties on imported state objects like `Mouse`, `Keybord`, and by interacting with the browser's DOM (`canvas.addEventListener`, `document.addEventListener`).
- **Error Handling:** The `onPointerMove` method includes a check (`if (!Pointer.active.has(event.pointerId)) return;`) to prevent processing events for pointers that are no longer active.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [Mouse](/src/core/mouse.ts), [Keybord](/src/core/keyboard.ts), [GamepadManager](/src/core/gamepad-manager.ts), [Pointer](/src/core/pointer.ts), [Engine](/src/engine.ts)