# PrefabInstances (`src/prefab/prefab-instances.ts`)

This file manages the lifecycle, state tracking, and updating of instances of prefabs within a scene, ensuring modifications persist across prefab updates.

## Look here to
- determine if a given entity is the root of a linked prefab instance
- find the highest ancestor entity that acts as a prefab instance root
- calculate the specific overrides applied to an instance compared to its original prefab data
- implement the process of rebuilding an instance when its source prefab data changes
- understand how instance modifications are preserved when the source prefab is updated
- see how all instances in a scene are checked and rebuilt based on prefab changes

## Not here
- The definition of a SceneEntity: ([entities/entity.md](/entities/entity.md))
- The definition of a Scene: ([entities/scene.md](/entities/scene.md))
- The structure of serialized data: ([interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md))

## How it works
### Finding the Instance Root
1. Call `PrefabInstances.is(entity)` to check if an entity has `prefabUri` and non-empty `prefabIds`.
2. If not found, iterate up the hierarchy using `e = e.transform.parent?.parentEntity` within `PrefabInstances.rootOf(entity)` until `PrefabInstances.is(e)` returns true or the top of the hierarchy is reached.

### Calculating Overrides
1. Call `PrefabInstances.overrides(root, data)` to compute the differences.
2. This involves creating a reverse map from prefab IDs to instance IDs (`back`).
3. It serializes the instance subtree (`instance`) and computes overrides using `PrefabOverrides.compute`, passing in the ID mapping and a callback to resolve IDs using the `back` map.

### Refreshing a Single Instance
1. Determine the initial `overrides`: use `options.previous` if provided, otherwise use `root.prefabOverrides`.
2. If `options.keep === 'rootTransform'`, filter the overrides to only retain transform changes targeting the root entity.
3. Obtain the parent entity (`parent = root.transform.parent`).
4. Serialize the old instance subtree (`old = Prefabs.subtree(root)`).
5. Instantiate the new structure using `Prefabs.instantiate`, passing the current `overrides` and `parent`.
6. Remove all entities from the old subtree (`old`) from the scene.
7. Re-insert the new root entity (`result.root`) into the scene's object array at the original index (`index`).
8. Filter the new entity IDs (`result.root.prefabIds`) to only include those that still exist in the live set of entities.

### Refreshing All Instances
1. Filter scene objects to find roots that are instances and are not nested within other instances (`outer`).
2. Iterate over `outer`, using a `cache` map to manage asynchronous loading of `PrefabData` via `loadPrefab`.
3. For each root, check if the `PrefabOverrides.contentHash(data.objects)` matches `root.prefabHash`. If they match, skip.
4. If data is new, call `PrefabInstances.rekey(root, data)` to update ID mappings.
5. Call `PrefabInstances.refresh(gl, scene, root, data)` and collect the resulting root entity.

### Rekeying Instance IDs
1. Determine the expected next prefab IDs from the new data (`next = PrefabIdMatch.places(data.objects, data.root)`).
2. Identify stale IDs in the root's current `prefabIds` that are missing from `next`.
3. Serialize the instance subtree (`instance`).
4. Match stale IDs against the new structure using `PrefabIdMatch.match`.
5. Update `root.prefabIds` with the new mappings found in `ids`.
6. If overrides exist, remap them using `PrefabIdMatch.remapOverrides`.

## Changing it
### Changing how instance overrides are calculated
1. Modify `PrefabInstances.overrides` to alter the input data or the callback used in `PrefabOverrides.compute`.
2. If the logic depends on bone identification, review `PrefabInstances.animatedBones` to ensure the filtering logic is correct.

### Modifying the instance refresh behavior
1. Adjust the logic within `PrefabInstances.refresh` to change how `overrides` are initialized (e.g., changing the default fallback from `root.prefabOverrides` to something else).
2. If preserving transform is not the only goal, modify the filtering logic inside the `if (options.keep === 'rootTransform')` block.

## Contracts & pitfalls
- `rootOf` relies on the entity hierarchy (`e.transform.parent?.parentEntity`) being correctly structured for traversal.
- `refresh` assumes that `scene.objects` is an array that can be reliably indexed and spliced to maintain scene order.
- `rekey` assumes that `PrefabIdMatch.places` correctly generates a complete map of object locations for both the old and new data structures.
- `animatedBones` relies on behaviours having `boneIds` or the behaviour type/class being 'Animator' with non-empty `clipUris`.

## Configuration
No configuration.
