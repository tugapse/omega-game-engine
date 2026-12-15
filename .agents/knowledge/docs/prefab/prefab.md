# Prefab Management (`src/prefab/prefab.ts`)

This file defines the data structures and core logic for creating, instantiating, modifying, and refreshing reusable prefab assets within the scene graph.

## Look here to
- How do I convert an existing `SceneEntity` into a reusable `PrefabData` asset?
- What is the process for placing a prefab copy into a scene, including applying custom overrides?
- How can I detect if a linked prefab instance needs to be rebuilt because the source prefab changed?
- Where is the logic to map internal IDs when duplicating a prefab to ensure unique instances?
- How do I calculate the differences (overrides) between an instance and its original prefab definition?

## Not here
- The definition of `SceneEntity` or its methods: ([entities/entity.ts](/entities/entity.md)).
- The details of scene loading and entity management: ([managers/scene-manager.ts](/managers/scene-manager.md)).
- The definition of the underlying model instantiation process: ([model/model-instantiator.ts](/model/model-instantiator.md)).
- The structure of the raw serialized data: ([interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts)).

## How it works
### Creating a Prefab from an Entity
1. Call `entitySubtree(root)` to traverse the entity and collect all non-transient descendants in depth-first order.
2. Map these entities to `JsonSerializedData` using `e.toJsonObject()`.
3. Modify the root object's transform to remove parent references and set `prefabUri`/`prefabHash` to empty strings.
4. Collect texture maps using `textureMapsOf(renderers)` and construct the `PrefabData` object, optionally including `PrefabSource`.

### Instantiating a Prefab
1. Check if the input `data` conforms to `PrefabData` using `isPrefabData`.
2. Determine ID mapping: If `options.keepIds` is true, IDs are kept; otherwise, `remapPrefabIds` generates fresh UUIDs, potentially reusing IDs from `options.ids`.
3. Apply overrides using `applyOverrides` based on `options.overrides`.
4. Load necessary textures via `SceneManager.instaciateAndLoadSceneTextures`.
5. Instantiate scene objects using `SceneManager.instaciateSceneObjects`.
6. Set instance metadata (like `prefabUri`, `prefabIds`, `prefabOverrides`) on the root entity if `options.prefabUri` is provided.
7. Add the resulting entities to the scene in order.

### Refreshing a Linked Prefab Instance
1. Determine the base overrides: Use `options.previous` to calculate overrides if available, otherwise use `root.prefabOverrides`.
2. If `options.keep === 'rootTransform'`, filter overrides to only retain transform changes at the root level.
3. Call `instantiatePrefab` using the original prefab's ID map (`root.prefabIds`) and the calculated overrides.
4. Remove the old entities from the scene using `scene.removeEntity(entity)`.
5. Re-insert the new root entity into the scene at the original index to maintain scene order.
6. Filter the new root's `prefabIds` map to only include IDs that still exist in the newly instantiated entities.

### Converting Instance back to Prefab
1. Call `prefabFromEntity(root, ...)` to capture the instance's current state as a new prefab structure.
2. Create a reverse ID map (`back`) from instance IDs to prefab IDs.
3. Remap the objects using `remapPrefabIds` based on this reverse map.
4. Update the root's transform in the resulting prefab data to reflect the instance's current position/rotation/scale.

## Changing it
### Modifying Prefab Instantiation Behavior
1. Adjust the logic within `instantiatePrefab` to change how IDs are generated or mapped when `options.keepIds` is false.
2. If changing ID generation, ensure `remapPrefabIds` is updated or that the default `uuidv4` function is replaced.
3. Update documentation/tests for `InstantiatePrefabOptions` to reflect new ID handling.

### Implementing Custom Prefab Refresh Logic
1. Modify `refreshPrefabInstance` to use a different mechanism than `instanceOverrides` when calculating the base overrides.
2. If changing the comparison logic, ensure `instanceOverrides` is updated to handle the new comparison criteria.
3. Update the logic in `refreshPrefabInstance` to correctly handle the removal and re-insertion of entities in `scene.objects`.

### Changing how Prefab Source is Tracked
1. Modify `prefabFromEntity` to accept a new optional parameter in the options object.
2. Update the construction of the `PrefabSource` object within `prefabFromEntity` to include this new data point.
3. Update `modelToPrefab` to pass this new information when creating the source for the resulting prefab.

## Contracts & pitfalls
- `entitySubtree` relies on `entity.transform.children` and `child.parentEntity` being correctly populated for traversal; failure here breaks prefab creation.
- `remapPrefabIds` assumes that all IDs encountered in `ownIds` are strings; non-string IDs will cause unexpected behavior.
- `instantiatePrefab` requires `SceneManager.instaciateAndLoadSceneTextures` to complete successfully before entity creation proceeds.
- `refreshPrefabInstance` relies on `scene.objects` maintaining a predictable index order for correct entity placement after refresh.
- `prefabFromInstance` assumes the root entity's UUID (`root.uuid`) can be reliably mapped back to the original prefab root ID using `root.prefabIds`.

## Configuration
No configuration.
