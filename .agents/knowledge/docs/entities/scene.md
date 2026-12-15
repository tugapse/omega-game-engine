# Scene (`src/entities/scene.ts`)

This file defines the `Scene` class, which acts as the primary container for all entities, manages the rendering pipeline, and controls the lifecycle (update/draw) of the 3D world state.

## Look here to
- How to apply a quality preset across the entire scene, affecting terrain settings?
- Where is the main entry point for scene updates and drawing logic?
- How do I serialize or deserialize the entire state of a scene, including its entities?
- What methods are available to query entities by tag, UUID, or class name?
- How should I manage resource handles to prevent memory leaks when destroying a scene?

## Not here
- The specific implementation details of rendering behaviors are in [behaviours/renderer/renderer-behaviour.md](/behaviours/renderer/renderer-behaviour.md).
- The structure of quality presets is defined in [core/render/engine-quality.ts](/core/render/engine-quality.ts).
- The definition of various entity types is in [enums/entity-type.enum.ts](/enums/entity-type.enum.ts).
- The structure for JSON data serialization is defined in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).

## How it works
### Scene Initialization
1. The `constructor` initializes `_objects` as an empty array, sets `behaviours` to empty, creates a `SceneFog`, and instantiates `RenderPipeline`.
2. `_renderPipeline.initialize(this)` is called to set up the pipeline with the scene context.

### Scene Update Flow
1. The `update(ellapsed: number)` method first checks if the scene is destroyed.
2. If `Camera.mainCamera` exists, `Camera.mainCamera.update(ellapsed)` is called.
3. All scene `behaviours` execute `beforeUpdate(ellapsed)`.
4. If `isRunning` is false AND `inEditMode` is true AND `objects` has elements, entities marked with `updateInEditor` are updated, followed by all scene `behaviours` executing `update(ellapsed)`.
5. If `isRunning` is false, the update loop exits early.
6. If `isRunning` is true, `ellapsedTime` is incremented by `ellapsed`.
7. All active entities (`e.active`) iterate and call `object.update(ellapsed)`.
8. All scene `behaviours` execute `afterUpdate()`.

### Scene Draw Flow
1. The `draw()` method checks if the scene is destroyed, if `gl` is set, and if `Camera.mainCamera` exists.
2. If checks pass, `this._renderPipeline.draw()` is called to execute the rendering sequence.

### Scene Serialization/Deserialization
1. `toJsonObject()` iterates through objects, filters out transient ones, and maps mesh data using `textureMapsOf` to collect texture data.
2. It serializes `_renderPipeline` and `sceneFog` using their respective `toJsonObject()` methods.
3. `fromJson(jsonObject)` reconstructs the scene by instantiating `RenderPipeline` (using `ObjectInstanciator` if available), deserializing `sceneFog`, and calling `addEntity` for every object in `jsonObject['objects']`.

## Changing it
### Adding a new entity type to the scene
1. Define the new entity class inheriting from `SceneEntity`.
2. Ensure the new entity implements necessary lifecycle methods (`initialize`, `update`, `destroy`).
3. Update the logic in `toJsonObject()` if the new entity requires special serialization handling (e.g., mesh data).

### Modifying scene update logic for editor mode
1. Locate the conditional block in `update(ellapsed: number)` that checks `!this.isRunning && this.inEditMode && this.objects?.length`.
2. Adjust the filtering logic (`this.objects.filter((ob) => ob.updateInEditor)`) or the execution order of `behaviours` within this block.

## Contracts & pitfalls
- The `_renderPipeline` must be initialized via `_renderPipeline.initialize(this)` after construction, and its state must be managed via `fromJson` and `toJsonObject`.
- `addEntity` requires calling `entity.initialize()` immediately upon addition.
- `destroy()` must be called to release resources; this method iterates over `_objects` and releases resources held in `resourceHandles`.
- `applyTerrainQuality` relies on entities having a `behaviours` array where some behaviours can be cast to `{ applyTerrainQuality?: (q: TerrainQuality) => void }`.
- `textureMapsOf` relies on `RendererBehaviour` having a `shader` property containing a `material` object that holds `CubemapTexture` or `Texture` instances.

## Configuration
No configuration.
