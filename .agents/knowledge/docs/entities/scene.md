# Scene (`src/entities/scene.ts`)

This file defines the `Scene` class, which acts as the primary container for all entities, managing the scene's lifecycle, rendering pipeline, and state serialization.

## Look here to
- How do I modify the scene's update loop when it is running versus when it is in edit mode?
- Where is the logic to apply rendering quality presets across all entities and their behaviours?
- How should I ensure resources are properly released when the scene is destroyed?
- How do I serialize or deserialize the entire scene state, including entities and render pipeline data?
- How can I retrieve entities based on their name, UUID, or class type?

## Not here
- The definition of individual entities: handled by [./entity.ts](/src/entities/scene.ts).
- Specific rendering logic: managed by the `RenderPipeline` ([../core/render.md](/src/core/render.ts)).
- Behaviour definitions: managed by [interfaces/scene-behaviour.ts](/src/interfaces/scene-behaviour.ts).
- Resource handling details: managed by [core/resources/resource-cache.ts](/src/core/resources/resource-cache.ts).

## How it works
### Scene Initialization
1. The `Scene` constructor initializes an empty list of objects (`_objects`) and behaviours.
2. It creates a `SceneFog` instance and a `RenderPipeline` instance.
3. The `_renderPipeline` is initialized using `this` scene instance.

### Scene Update Flow (Editor Mode)
1. If `isRunning` is false AND `inEditMode` is true AND `objects` has elements:
    a. Entities marked with `updateInEditor` are updated via `entity.update(ellapsed)`.
    b. All scene behaviours are updated via `behaviour.update(ellapsed)`.

### Scene Update Flow (Runtime Mode)
1. If `isRunning` is true:
    a. `ellapsedTime` is incremented by `ellapsed`.
    b. All active entities (`e.active`) are updated via `object.update(ellapsed)`.
    c. All scene behaviours execute `afterUpdate()`.

### Scene Drawing Flow
1. If the scene is not destroyed, has a `gl` context, and `Camera.mainCamera` exists:
    a. `this._renderPipeline.draw()` is called.

### Scene Destruction Flow
1. Iterate over all `objects` and call `child.destroy()`.
2. Clear and release all resources held in `resourceHandles`.
3. Call `this._renderPipeline.destroy()`.
4. Call `super.destroy()`.

## Changing it
### Modifying Entity Retrieval Logic
1. Change the filtering logic within `getEntitieByName`, `getEntitieClassByName`, or `getEntitieByUuid` if a different search criteria is needed.
2. Ensure any downstream code relying on the return type (`SceneEntity | undefined` or `SceneEntity[]`) is updated accordingly.

### Altering Scene State Persistence
1. Modify the logic inside `fromJson` to handle new or different structures within `jsonObject['renderPipeline']` or `jsonObject['objects']`.
2. If adding new serializable data, ensure the corresponding `toJsonObject` method is implemented on the relevant entity/component.

## Contracts & pitfalls
- The `_renderPipeline` must be initialized with `this` scene instance in the constructor.
- `applyTerrainQuality` relies on behaviours implementing a specific optional function signature: `applyTerrainQuality?: (q: TerrainQuality) => void`.
- `update` logic has a specific branching condition: runtime update only occurs if `isRunning` is true, while editor update runs if `isRunning` is false and `inEditMode` is true.
- `toJSONObject` filters out transient entities (`!o.transient`) when serializing the `objects` array.
- `textureMapsOf` requires renderers to have a `shader.material` property containing instances of `CubemapTexture` or `Texture` to populate texture maps.

## Configuration
No configuration.
