# SceneManager (`src/managers/scene-manager.ts`)

This static class manages the complete lifecycle of scenes, including loading scene data from JSON, instantiating all associated entities, meshes, and textures, and creating snapshots of the current scene state.

## Look here to
- How to load a complete scene from a `JsonSerializedData` object, including setting up the WebGL context.
- Where to find the logic for loading textures and cubemaps referenced within scene JSON data.
- How to instantiate entities and their associated behaviours from raw JSON data.
- Where to find the logic that resolves parent-child relationships between entities after instantiation.
- How to generate a serializable snapshot of an existing `Scene` instance.

## Not here
- The definition of a single `SceneEntity` or `Scene` object: see [entities/entity.md](/entities/entity.md) and [entities/scene.md](/entities/scene.md).
- The specific implementation details of resource acquisition (e.g., network calls): see [core/resources/resource-manager.ts](/core/resources/resource-manager.ts).
- The logic for resolving entity references across different parts of the scene graph: see [core/entity-refs.ts](/core/entity-refs.md).

## How it works
### Loading a Scene
1. Call `SceneManager.loadScene(gl, jsonData, scene)`: If no `scene` is provided, a new `Scene` is created and set up with the `gl` context.
2. `SceneManager.instaciateSceneMeshes(meshMaps)` is called to create a map of `MeshData` objects from the JSON.
3. `SceneManager.instaciateAndLoadSceneTextures(textureMaps, gl, scene)` is called, which uses `Resources.for(gl)` to acquire textures or cubemaps and calls `scene.holdResource()` for each.
4. `SceneManager.instaciateSceneObjects(scene, objects, meshes, gl)` is called to build entities and behaviours.
5. `scene.fromJson(jsonData)` is called to finalize the scene state from the JSON.

### Instantiating Objects and Entities
1. `SceneManager.instaciateSceneObjects` iterates over `objects`. For each object, it calls `this.instanciateEntity` to create the `SceneEntity` and stores its `Transform`.
2. It then calls `this.instanciateBehaviours` to create and attach behaviours, linking them to the scene and meshes.
3. After iterating, `SceneManager.prepareTransforms` links parent/child transforms based on UUIDs.
4. Finally, `SceneManager.resolveEntityRefs` links entity fields using `EntityRefs.resolve` against the map of created entities.

### Creating a Scene Snapshot
1. Call `SceneManager.creatSceneSnapshot(scene)`: This delegates the serialization entirely to `scene.toJsonObject()`.

## Changing it
### Modifying Texture Loading Strategy
1. Modify `SceneManager.instaciateAndLoadSceneTextures` to alter how `textureJsonData` is processed.
2. If changing how resources are acquired, ensure the `Resources.for(gl)` call remains valid for the target environment.
3. If changing the resource type (e.g., from `textures` to `cubemaps`), update the logic within the `if/else if` block.

### Changing Entity Instantiation Logic
1. Modify `SceneManager.instanciateSceneObjects` to alter the order of operations (e.g., resolving transforms before instantiating entities).
2. If changing how entity references are resolved, update the call to `SceneManager.resolveEntityRefs` or `SceneManager.prepareTransforms`.
3. If changing how behaviours are attached, modify `SceneManager.instanciateBehaviours` to alter the reliance on `ObjectInstanciator.instanciateObjectFromJsonData`.

## Contracts & pitfalls
- `loadScene` assumes that `meshMaps`, `objects`, and `textureMaps` within `jsonData` are structured as expected by the internal instantiation methods.
- `instaciateSceneObjects` relies on `SceneManager.prepareTransforms` running *after* all entities are created to correctly link parent/child transforms.
- `resolveEntityRefs` relies on `scene.getEntitieByUuid(id)` being able to find entities, falling back to `null` if not found, which results in a warning but no crash.
- Textures are held by the `Scene` instance via `scene.holdResource()`; the scene is responsible for releasing them upon destruction.

## Configuration
No configuration.
