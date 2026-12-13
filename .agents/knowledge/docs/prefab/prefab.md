# Prefab Management (`src/prefab/prefab.ts`)

This file defines the structure and logic for serializing scene entities into reusable PrefabData, instantiating those prefabs into scenes, and managing the lifecycle of linked instances.

## Look here to
- How to convert a live `SceneEntity` into a serializable `PrefabData` structure.
- How to create a new, independent copy (instance) of a prefab in a scene.
- How to update an existing linked instance when the source prefab changes (`refreshPrefabInstance`).
- What data must be present on a root entity to identify it as a linked prefab instance.
- How to apply runtime modifications (overrides) to a prefab instance during instantiation.
- How to convert a model asset directly into a `PrefabData` structure.

## Not here
- The definition of a `SceneEntity` or its serialization methods ([entities/entity.md](/entities/entity.md)).
- The core logic for loading textures or managing the scene graph ([managers/scene-manager.ts](/managers/scene-manager.ts)).
- The specific details of model instantiation ([model/model-instantiator.ts](/model/model-instantiator.md)).

## How it works
### Creating a Prefab from an Entity
1. Call `entitySubtree(root)` to gather all non-transient, non-destroyed entities under the root.
2. Map these entities to `JsonSerializedData` objects using `e.toJsonObject()`.
3. Modify the root object by setting `parent: undefined`, `prefabUri: ''`, and clearing `prefabIds`/`prefabOverrides`.
4. Collect texture maps using `textureMapsOf(renderers)` and construct the `PrefabData` object, optionally including `PrefabSource`.

### Instantiating a Prefab
1. Determine if IDs should be reused (`options.keepIds`) or freshly generated using `remapPrefabIds`.
2. Apply user-defined overrides using `applyOverrides` based on the remapped objects.
3. Load required textures into the scene using `SceneManager.instaciateAndLoadSceneTextures`.
4. Create scene objects using `SceneManager.instaciateSceneObjects`.
5. Set instance properties on the root entity (e.g., `prefabUri`, `prefabIds`, `prefabOverrides`) if `options.prefabUri` is provided.
6. Add the root and subsequent entities to the scene in order.

### Refreshing a Prefab Instance
1. Determine the necessary overrides: either calculate them from the current instance state against the `previous` prefab data, or use the stored `root.prefabOverrides`.
2. If `options.keep === 'rootTransform'`, filter overrides to only retain changes affecting the root's transform.
3. Call `instantiatePrefab` using the instance's existing IDs (`root.prefabIds`) and the calculated overrides.
4. Remove the old entities from the scene using `scene.removeEntity(entity)` for all entities in the old subtree.
5. Re-insert the new root into the scene at the original index to maintain scene order.
6. Filter the resulting `prefabIds` map to only include IDs that still exist in the newly instantiated entities.

### Refreshing All Prefab Instances
1. Filter scene objects to find outer instances that are not nested within other instances.
2. For each outer instance, check its `prefabUri` against a cache to load the latest `PrefabData` using `loadPrefab`.
3. If the content hash of the loaded data differs from the instance's `root.prefabHash`, call `refreshPrefabInstance`.
4. Collect and return the roots of all entities that were successfully rebuilt.

## Changing it
### Modifying Prefab Serialization Logic
1. Update `prefabFromEntity` if the definition of what constitutes a "prefab" needs to change (e.g., which behaviours are included).
2. If the structure of `PrefabData` changes, update `isPrefabData` accordingly.

### Changing ID Remapping Behavior
1. Modify `remapPrefabIds` if the default ID generation (`uuidv4()`) needs to be replaced or if the logic for handling non-string IDs needs adjustment.

### Customizing Instance Refresh Behavior
1. Adjust the logic within `refreshPrefabInstance` if the rules for retaining overrides when `options.keep === 'rootTransform'` need refinement.
2. If the scene object ordering logic needs to be more robust, modify the index finding and splicing logic in `refreshPrefabInstance`.

## Contracts & pitfalls
- `prefabFromEntity` assumes that the first entity in the `entitySubtree` is the intended root for the prefab definition.
- `remapPrefabIds` relies on `ownIds` correctly identifying all relevant UUIDs across entities, transforms, and behaviours.
- When using `refreshPrefabInstance`, the instance's original position in the scene (`index`) must be correctly maintained by the caller if the scene object list is modified externally.
- `prefabFromInstance` requires the `root.prefabIds` map to correctly map instance IDs back to the original prefab IDs for remapping.
- `refreshPrefabInstances` relies on `loadPrefab` returning `null` if the prefab URI is no longer valid; the instance remains untouched in this case.

## Configuration
No configuration.
