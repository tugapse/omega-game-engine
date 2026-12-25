# Scene (`src/entities/scene.ts`)

This file defines the `Scene` class, which acts as the primary container for all entities, managing the lifecycle, rendering pipeline, physics, and state serialization for a 3D environment.

## Look here to
- How to implement custom scene-level logic that runs before or after entity updates?
- Where to modify the scene's default rendering quality settings?
- How to ensure a specific resource (like a texture) remains loaded while the scene exists?
- What is the correct flow for deserializing a scene from a JSON object?
- How to find all entities or behaviours of a specific type within the scene?
- How to control the frame rate simulation by adjusting the maximum step time?

## Not here
- The definition of individual entity behavior logic: see [behaviours/entity-behaviour.md].
- The specific implementation of rendering logic: see [core/render/scene-index.ts](/core/render/scene-index.md) and [core/render.ts](/core/render.md).
- The structure of entity data: see [entities/entity.md](/entities/entity.md).
- The definition of physics settings: see [physics/scene-physics-settings.ts](/physics/scene-physics-settings.md).

## How it works
### Scene Initialization
1. The `constructor` initializes internal arrays (`_objects`, `behaviours`), sets default `SceneFog`, creates a `RenderPipeline`, and calls `_renderPipeline.initialize(this)`.
2. The `fromJson` method reconstructs the scene state: it instantiates `RenderPipeline` from JSON, initializes it, loads `SceneFog`, `SceneIndex`, and `ScenePhysicsSettings`, then iterates through `jsonObject['objects']` calling `addEntity` for each.

### Scene Update Flow (Game Loop)
1. If `isRunning` is true, `startBehaviours()` runs first to trigger `onStart` and `onReady` for new behaviours.
2. `Camera.mainCamera` is updated.
3. All scene behaviours execute `beforeUpdate(ellapsed)`.
4. If `isRunning` is false AND `inEditMode` is true AND objects exist, entities run `updateInEditor` or `updateInEditMode`, and behaviours run `update(ellapsed)`.
5. If `isRunning` is true, the elapsed time is capped by `Scene.MAX_STEP` to determine the `step`.
6. The scene's `ellapsedTime` is incremented by `step`.
7. All active objects run `object.update(step)`.
8. All scene behaviours execute `afterUpdate()`.

### Scene Drawing Flow
1. The `draw()` method checks for scene destruction or missing GL context.
2. It calls `this._renderPipeline.draw()`.

### Entity Management Flow
1. `addEntity(entity)`: Checks for destruction, sets the entity's `scene` property, pushes to `_objects`, and calls `entity.initialize()`.
2. `removeEntity(entity)`: Checks for destruction, finds the entity index, splices it from `_objects`, and calls `entity.destroy()`.
3. `removeTree(entity)`: Iterates over descendants in reverse, calling `removeEntity` on each child, then detaches the entity's transform parent, and finally calls `removeEntity` on the root entity.

## Changing it
### Modifying Scene Update Timing
1. Change the constant `Scene.MAX_STEP` to alter the maximum time step allowed per frame.
2. If the change requires different logic for editor vs. running mode, modify the conditional block within `update(ellapsed)` that checks `!this.isRunning && this.inEditMode`.

### Customizing Scene Rendering Quality
1. To change how quality presets affect the scene, modify the logic inside `applyQuality(quality: RenderQuality)`.
2. Ensure that any entity behaviour that needs to react to terrain quality is correctly cast and updated via `applyTerrainQuality(terrain: TerrainQuality)`.

### Implementing Scene-Specific Lifecycle Hooks
1. To add a new scene-level action that runs before entity updates, implement a new method and call it within the `update(ellapsed)` flow, ideally before `this.behaviours.forEach((behaviour) => behaviour.beforeUpdate(ellapsed))`.
2. To hook into the start sequence, modify `startBehaviours()` to include the new logic after the `fresh` behaviours are identified.

## Contracts & pitfalls
- The `_objects` array must only contain `SceneEntity` instances; adding other types will break iteration logic.
- The `renderPipeline` must be initialized via `_renderPipeline.initialize(this)` after construction or deserialization.
- When deserializing, if `this.gl` is set, the old pipeline's `destroy()` must be called before setting the new pipeline's GL context.
- `Scene.MAX_STEP` dictates the maximum time jump; if this is too high, physics/updates may become unstable.
- `holdResource()` must be called for any resource that needs to persist beyond the scope of a single frame or immediate operation.

## Configuration
No configuration.
