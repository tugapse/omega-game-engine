# Engine (`src/engine.ts`)

This file defines the `Engine` class, which serves as the central orchestrator for initializing, managing, updating, and rendering the application's state, including scene management and dependency resolution.

## Look here to
- How do I initialize the engine, providing the necessary canvas element?
- Where do I register all the core services and dependencies for the application?
- How should I swap out the currently active scene in the engine?
- What is the lifecycle method for updating the scene based on time elapsed?
- How is the engine notified when the application window loses or gains focus?

## Not here
- The specific implementation details of resource loading are in the resource manager ([core/resources/resource-manager.md](/core/resources/resource-manager.md)).
- The definition of core resource types is in ([core/resources/resources.md](/core/resources/resources.md)).
- The specific logic for event handling is managed by `EngineEventManager` (not detailed here).

## How it works
### Engine Initialization Flow
1. An instance of `Engine` is created, initializing the `DependencyManager`.
2. `initialize(canvas: HTMLCanvasElement)` is called, creating `EngineEventManager` using the engine instance and the provided canvas.
3. `eventManager.initialize()` is called to set up event listeners.
4. `registerDependencies()` is called to populate the `DependencyManager`.

### Main Runtime Loop Flow
1. The engine's state is updated by calling `update(deltaTime: number)`, which delegates the call to the current scene's `update(deltaTime)`.
2. The engine's rendering is triggered by calling `render()`, which delegates the call to the current scene's `draw()`.
3. The engine's state is cleaned up by calling `destroy()`, which delegates the call to the current scene's `destroy()`.

## Changing it
### Changing the Scene Lifecycle
1. Modify the `loadScene(scene: Scene)` method to incorporate pre-loading checks or validation before setting `this.scene`.
2. Ensure that the new `Scene` instance correctly implements `initialize()`, `update(deltaTime: number)`, `draw()`, and `destroy()`.

### Modifying Focus State Handling
1. Adjust `handleFocusChange(isFocused: boolean)` to change how `this.isTabActive` is determined, potentially reading from a different global state source instead of `document.visibilityState`.

## Contracts & pitfalls
- The `Engine` relies on the provided `canvas: HTMLCanvasElement` during `initialize` to correctly set up the `EngineEventManager`.
- The `update` and `render` methods rely on `this.scene` being non-null; calling them before `loadScene` will execute no-op logic due to optional chaining (`?.`).
- `handleFocusChange` sets `this.isTabActive` based on `document.visibilityState`, which is an external browser contract.
- The `DependencyManager` must be fully populated via `registerDependencies()` before any component attempts to resolve dependencies.

## Configuration
No configuration.
