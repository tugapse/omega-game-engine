# SceneManager (`src/managers/scene-manager.ts`)

This static class manages the entire lifecycle of a scene, handling loading from JSON, instantiating all entities, meshes, and textures, and creating scene snapshots.

## Look here to
- How to load a complete scene from a `JsonSerializedData` object, including setting the WebGL context.
- Where to find the logic for instantiating `MeshData` objects from raw JSON mesh data.
- How textures (including cubemaps) are loaded and associated with the scene during the loading process.
- How entity relationships (parent/child transforms) are finalized after all components are instantiated.
- How to generate a serializable snapshot of the current state of a `Scene` instance.

## Not here
- The definition of a `SceneEntity` or `Scene` instance: see [entities/entity.md](/entities/entity.md) and [entities/scene.md](/entities/scene.md).
- The logic for acquiring specific resources like textures or cubemaps: see [core/resources/resource-manager.ts](/core/resources/resource-manager.ts).
- The mechanism for creating individual objects from JSON data: see [core/object-instanciator.ts](/core/object-instanciator.ts).

## How it works
### Loading a Scene
1. `SceneManager.loadScene` is called with `gl`, `jsonData`, and an optional `scene`.
2. A `Scene` instance is initialized or reused, and its `gl` context is set via `scene.setGlRenderingContext(gl)`.
3. `SceneManager.instaciateSceneMeshes` processes `meshMaps` from `jsonData` to create a map of `MeshData`.
4. `SceneManager.instaciateAndLoadSceneTextures` iterates over `textureMaps`, acquiring textures or cubemaps via `Resources.for(gl)` and calling `scene.holdResource`.
5. `SceneManager.instaciateSceneObjects` processes `objects` from `jsonData`, calling `instanciateEntity` and `instanciateBehaviours` for each object.
6. `SceneManager.prepareTransforms` links parent/child relationships using the UUIDs generated during instantiation.
7. `scene.fromJson(jsonData)` finalizes the scene state.
8. The resulting `Scene` instance is returned.

### Creating a Scene Snapshot
1. `SceneManager.creatSceneSnapshot` is called with a `Scene` instance.
2. The scene calls `scene.toJsonObject()` to generate and return the `JsonSerializedData`.

## Changing it
### Modifying Texture Loading Logic
1. Modify `SceneManager.instaciateAndLoadSceneTextures` to change how `textureJsonData.url` or `textureJsonData.uris` are processed.
2. Ensure the required resource acquisition methods on `resources.textures` or `resources.cubemaps` are correctly called.

### Altering Entity Instantiation Sequence
1. Modify `SceneManager.instaciateSceneObjects` to change the order of operations (e.g., calling `instanciateBehaviours` before `instanciateEntity`).
2. If the order changes, verify that `SceneManager.prepareTransforms` still correctly resolves dependencies based on the resulting `instanciatedTransforms`.

## Contracts & pitfalls
- `loadScene` assumes that if `textureJsonData.url` is present, it is a standard texture URL, and if `textureJsonData.uris` is present, it is a cubemap definition.
- `SceneManager.prepareTransforms` relies on all transforms being present in `instanciatedTransforms` before it runs; the order of iteration in `instaciateSceneObjects` must ensure this prerequisite is met.
- `instanciateBehaviours` relies on `meshes` map having the correct `meshDataId` keys to look up `MeshData` instances.
- The comment in `loadScene` indicates that cache clearing is deliberately omitted to prevent GPU memory leaks associated with texture unloading.

## Configuration
No configuration.
