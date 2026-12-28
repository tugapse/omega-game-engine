# Engine (`src/engine.ts`)

This file is responsible for managing the lifecycle, state, and core components of the application engine, including scene management, dependency resolution, and input handling integration.

## Look here to
- How to initialize the engine with a specific canvas element
- Where to set the `autoUpdateInput` flag to control input updating timing
- How to swap out the active scene in the running application
- What methods are available to stop and clean up the engine resources
- How to react to changes in the browser window or tab focus state

## Not here
- The definition of a `Scene` object itself ([./entities.ts](/src/entities.md)).
- The implementation details of dependency resolution ([./managers/DependencyManager.ts](/src/managers/dependency-manager.md)).
- The specific input handling logic ([./input/input-system.ts](/src/input/input-system.md)).

## How it works
### Engine Initialization Flow
1. An `Engine` instance is created, initializing the `DependencyManager`.
2. `initialize(canvas)` is called, creating an `EngineEventManager` using the provided `canvas` and setting up the event manager.
3. `eventManager.initialize()` is called to set up event listeners.
4. `registerDependencies()` is called to populate the `DependencyManager`.

### Update and Render Flow
1. `update(deltaTime)` is called.
2. If `autoUpdateInput` is true, `Input.update()` is called.
3. The current scene's `update(deltaTime)` method is called (if a scene is loaded).
4. If `autoUpdateInput` is true, `InputFrame.clear()` is called.
5. `render()` is called, which executes `this.scene?.draw()`.

### Shutdown Flow
1. `destroy()` is called.
2. `eventManager?.destroy()` is called.
3. `scene?.destroy()` is called.

## Changing it
### Modifying Input Update Behavior
1. Change the `autoUpdateInput` property on the `Engine` instance to `false`.
2. Ensure that the external game loop is modified to call `Input.update()` manually before calling `engine.update(deltaTime)`.
3. Ensure the external game loop calls `InputFrame.clear()` after calling `engine.update(deltaTime)` if `autoUpdateInput` is false.

### Implementing Scene Lifecycle Hooks
1. Modify the `loadScene(scene)` method to execute custom logic before or after calling `scene.initialize()`.
2. Ensure that the `Scene` object passed to `loadScene` adheres to the expected interface, specifically having `initialize()`, `update(deltaTime)`, `draw()`, and `destroy()` methods.

## Contracts & pitfalls
- The `autoUpdateInput` flag dictates whether `Input.update()` and `InputFrame.clear()` run automatically within `update()`. If set to false, external code *must* manage these calls.
- `loadScene` assumes the provided `Scene` instance has already been fully constructed and is ready to be initialized.
- The `currentScene` getter relies on `this.scene` being set via `loadScene` or remaining undefined.
- `handleFocusChange` automatically updates `isTabActive` based on `document.visibilityState`.

## Configuration
No configuration.
