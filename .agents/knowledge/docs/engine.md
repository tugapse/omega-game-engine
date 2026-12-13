# Engine (`src/engine.ts`)

This file is responsible for managing the lifecycle, core components, and state of the entire application engine, including scene management and dependency resolution.

## Look here to
- How do I start the engine and register its core systems?
- Where do I set the active scene for rendering and updates?
- How should I handle changes in browser focus or tab visibility?
- What is the main entry point for engine initialization?

## Not here
- Resource loading specifics: handled by the resource manager ([core/resources/resource-manager.md](/core/resources/resource-manager.md)).
- Core resource definitions: found in ([core/resources/resources.md](/core/resources/resources.md)).
- Scene structure and behavior: defined in the `Scene` entity ([./entities.md](/src/entities.md)).

## How it works
### Engine Initialization Flow
1. Instantiate `Engine`, which initializes the `DependencyManager`.
2. Call `initialize(canvas)`:
    a. An `EngineEventManager` is created, receiving `this` (the `Engine` instance) and the `canvas` element.
    b. `eventManager.initialize()` is called to set up event listeners.
3. Call `registerDependencies()`:
    a. `dependencyManager.registerDependencies()` is executed to set up core services.
4. Call `loadScene(scene)`:
    a. The provided `scene` object is set as the engine's current scene.
    b. `scene.initialize()` is called to prepare the scene.
5. Runtime loop:
    a. `update(deltaTime)` calls `this.scene?.update(deltaTime)`.
    b. `render()` calls `this.scene?.draw()`.
6. Shutdown: `destroy()` calls `this.scene?.destroy()`.

### Focus Change Handling
1. `handleFocusChange(isFocused)` is called.
2. `this.isFocused` is set to `isFocused`.
3. `this.isTabActive` is set based on `document.visibilityState === 'visible'`.
4. `this.isWindowFocused` is set to `isFocused`.

## Changing it
### Modifying Engine Initialization Dependencies
1. Modify the `Engine` constructor to instantiate or inject a different `DependencyManager`.
2. Update `initialize(canvas)` if the new manager requires different setup parameters.
3. Ensure `registerDependencies()` correctly calls the new dependency setup logic.

### Changing Scene Lifecycle Hooks
1. Modify the `loadScene(scene)` method to perform additional setup steps on the `scene` object after assignment.
2. If the scene needs to be destroyed gracefully, ensure `destroy()` calls the appropriate cleanup method on the scene.

## Contracts & pitfalls
- The `Engine` relies on the provided `canvas: HTMLCanvasElement` in `initialize()` for event management setup.
- `isTabActive` is strictly tied to `document.visibilityState`, which is browser-dependent.
- The engine assumes that any loaded `Scene` object will implement `initialize()`, `update(deltaTime)`, `draw()`, and `destroy()`.
- State variables (`isFocused`, `isTabActive`, `isWindowFocused`) are updated synchronously within `handleFocusChange`.

## Configuration
No configuration.
