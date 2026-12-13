# SceneManager (`src/managers/scene-manager.ts`)

This static class manages the entire lifecycle of a scene, handling loading from JSON, instantiating meshes and entities, and serializing the current scene state.

## Look here to
- How do I load a scene from a JSON structure into a new or existing `Scene` instance?
- Where is the logic for loading textures (including cubemaps) referenced by the scene JSON?
- How are parent-child relationships between entities established after all objects are instantiated?
- What is the process for creating a snapshot of the current scene state?
- How are entity behaviours instantiated from the raw JSON data?

## Not here
- The definition of `SceneEntity` or `Scene` objects: see [entities/entity.md](/entities/entity.md) and [entities/scene.md](/entities/scene.md).
- The specific logic for acquiring textures or cubemaps: see [core/resources/resource-manager.ts](/core/resources/resource-manager.ts).
- The mechanism for instantiating generic objects: see [core/object-instanciator.ts](/core/object-instanciator.ts).

## How it works
### Loading a Scene
1. Call `SceneManager.loadScene(gl, jsonData, scene)`: Initializes the scene (or uses an existing one) and sets the GL context.
2. Call `SceneManager.instaciateSceneMeshes(meshMaps)`: Creates `MeshData` instances from mesh data.
3. Call `SceneManager.instaciateAndLoadSceneTextures(textureMaps, gl, scene)`: Iterates through texture maps, acquiring textures or cubemaps via `Resources.for(gl)` and calling `scene.holdResource()`.
4. Call `SceneManager.instaciateSceneObjects(scene, objects, meshes, gl)`: Iterates through entity JSONs, calling `instanciateEntity` and `instanciateBehaviours` for each.
5. Call `SceneManager.prepareTransforms(instanciatedTransforms, objects)`: Links parent/child transforms based on UUIDs after all transforms exist.
6. Call `scene.fromJson(jsonData)`: Finalizes scene state loading.

### Creating a Scene Snapshot
1. Call `SceneManager.creatSceneSnapshot(scene)`: Delegates to `scene.toJsonObject()` on the provided `Scene` instance.

## Changing it
### Modifying Texture Loading Behavior
1. Modify `SceneManager.instaciateAndLoadSceneTextures`: Adjust the logic inside the loop to handle new texture formats or data structures within `textureJsonData`.
2. Ensure the `Resources` object used (`Resources.for(gl)`) correctly maps to the required resource acquisition methods.

### Altering Entity Instantiation Flow
1. Modify `SceneManager.instaciateSceneObjects`: Change the order of operations if entity instantiation or behaviour setup needs to happen before transform preparation.
2. Update `SceneManager.instanciateEntity` or `SceneManager.instanciateBehaviours` if the input `JsonSerializedData` structure for entities or behaviours changes.

## Contracts & pitfalls
- `loadScene` relies on `scene.holdResource()` correctly managing GPU memory; failure to do so risks leaks.
- `prepareTransforms` assumes that if a parent UUID exists, the corresponding `Transform` object will be present in `instanciatedTransforms` map.
- `instanciateBehaviours` relies on `meshes` map containing `MeshData` instances keyed by `meshDataId` if `behaviourJsonData.mesh` is present.
- The logic for `instaciateAndLoadSceneTextures` assumes `textureJsonData` either has a `url` or an array `uris` for cubemaps.

## Configuration
No configuration.
