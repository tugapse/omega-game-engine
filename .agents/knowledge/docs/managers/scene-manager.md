# SceneManager (`src/managers/scene-manager.ts`)

This static class manages the complete lifecycle of a scene, handling the loading from JSON, instantiation of entities, meshes, and textures, and creating snapshots of the current scene state.

## Look here to
- How to load a scene from a `JsonSerializedData` object into a `Scene` instance.
- Where to find the logic for instantiating meshes from raw JSON data.
- How scene textures are loaded and held by the `Scene` instance during loading.
- How entity relationships (parents and references) are resolved after initial instantiation.
- How to create a serializable snapshot of an existing `Scene`.

## Not here
- The definition of individual `EntityBehaviour` types: handled by `core/object-instanciator.ts` ([core/object-instanciator.md]).
- The specific implementation details of resource acquisition (e.g., texture loading): handled by `core/resources/resources.ts` ([core/resources/resources.md]) and `core/resources/resource-manager.ts` ([core/resources/resource-manager.md]).
- The structure of the `Scene` object itself: defined in [entities/scene.ts](/entities/scene.md).

## How it works
### Loading a Scene
1. Call `SceneManager.loadScene(gl, jsonData, scene)`: Initializes the scene (or uses an existing one) and sets the GL context.
2. Call `SceneManager.instaciateSceneMeshes(meshMaps)`: Creates `MeshData` objects from mesh data in `jsonData`.
3. Call `SceneManager.instaciateAndLoadSceneTextures(textureMaps, gl, scene)`: Iterates texture maps, acquiring textures or cubemaps via `Resources.for(gl)` and having the `scene` hold them.
4. Call `SceneManager.instaciateSceneObjects(scene, objects, meshes, gl)`: Iterates entity data, calling `instanciateEntity` and `instanciateBehaviours` for each object.
5. `instaciateSceneObjects` calls `SceneManager.prepareTransforms` to link parents based on UUIDs.
6. `instaciateSceneObjects` calls `SceneManager.resolveEntityRefs` to resolve entity references across the scene.
7. Finally, `scene.fromJson(jsonData)` applies remaining data to the instantiated scene structure.

### Creating a Scene Snapshot
1. Call `SceneManager.creatSceneSnapshot(scene)`: Delegates to `scene.toJsonObject()` on the provided `Scene` instance.

## Changing it
### Modifying Scene Loading Behavior
1. Modify `SceneManager.loadScene`: Adjust the initial setup or how `scene` is initialized if the default `new Scene()` behavior needs alteration.
2. Modify `SceneManager.instaciateSceneMeshes`: Change how `MeshData` is constructed from raw mesh data in `meshMaps`.
3. Modify `SceneManager.instaciateAndLoadSceneTextures`: Change the logic for acquiring resources (e.g., adding a new resource type acquisition path) within the loop over `texturesMaps`.

### Altering Entity/Behaviour Instantiation
1. Modify `SceneManager.instanciateSceneObjects`: Change the order of operations (e.g., resolving references before preparing transforms).
2. Modify `SceneManager.instanciateBehaviours`: Change how `EntityBehaviour` objects are created or how they are populated from `behaviourJsonData`, potentially changing the dependency on `meshes` map.

## Contracts & pitfalls
- `loadScene` assumes that if `textureMaps` is present, it contains objects with either a `url` or `uris` property for texture/cubemap loading.
- `instaciateSceneObjects` relies on `SceneManager.prepareTransforms` running *after* all entities are instantiated, as parents might appear later in the `objects` array.
- `resolveEntityRefs` relies on `scene.getEntitieByUuid(id)` being able to find an entity if it wasn't instantiated in the current batch (e.g., a pre-existing prefab entity).
- The logic in `instaciateAndLoadSceneTextures` relies on `Resources.for(gl)` providing functional `textures` and `cubemaps` acquisitions.

## Configuration
No configuration.
