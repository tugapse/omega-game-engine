## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Engine** | [src/engine.ts](/src/engine.ts) |

This component serves as the primary orchestrator and entry point for the entire application engine. Its main responsibility is to manage the lifecycle of the core systems, including initializing dependencies, managing the active scene, and providing the primary interface for game loop operations like updating and rendering.

It functions as a high-level service controller within the application architecture. It coordinates interactions between the [DependencyManager](/src/managers/dependency-manager.md), the [EngineEventManager](/src/managers/engine-event-manager.md), and the currently loaded [Scene](/src/entities/scene.md), ensuring all subsystems are correctly initialized and communicating.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Engine` | Class | The main engine controller. Manages state, dependencies, and the active scene. |
| `currentScene` | Getter | Returns the currently active [Scene](/src/entities/scene.md). |
| `initialize(canvas: HTMLCanvasElement)` | Method | Sets up the engine by instantiating and initializing the [EngineEventManager](/src/managers/engine-event-manager.md) using the provided canvas context. |
| `registerDependencies()` | Method | Triggers the [DependencyManager](/src/managers/dependency-manager.md) to register all necessary core dependencies. |
| `loadScene(scene: Scene)` | Method | Sets the active scene to the provided [Scene](/src/entities/scene.md) instance and calls its initialization method. |
| `update(deltaTime: number)` | Method | Executes the update logic on the current scene, passing the time elapsed since the last frame. |
| `render()` | Method | Executes the drawing logic on the current scene. |
| `destroy()` | Method | Calls the destruction lifecycle method on the current scene. |
| `handleFocusChange(isFocused: boolean)` | Method | Updates the engine's internal focus states based on whether the application window or tab gains/loses focus. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The engine maintains internal state flags (`isFocused`, `isTabActive`, `isWindowFocused`) which are updated upon calling `handleFocusChange`. Initialization involves creating instances of `DependencyManager` and `EngineEventManager`. The core loop methods (`update`, `render`, `destroy`) delegate execution to the currently held `scene` instance.
- **Side Effects:** Interacts with global browser state via `document.visibilityState` within `handleFocusChange`. It also requires an `HTMLCanvasElement` during initialization, implying interaction with the DOM.
- **Error Handling:** No explicit exception handling is implemented within the methods shown; operations on the scene use optional chaining (`?.`) to prevent runtime errors if `this.scene` is null or undefined.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [Scene](/src/entities/scene.md), [DependencyManager](/src/managers/dependency-manager.md), [EngineEventManager](/src/managers/engine-event-manager.md), [Resources](/src/core/resources/resources.md), [ResourceManager](/src/core/resources/resource-manager.md)