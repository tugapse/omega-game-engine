# PrefabOverrides (`src/prefab/prefab-overrides.ts`)

This file defines the structure and logic for calculating and applying differences (overrides) between a base prefab definition and a specific entity instance derived from it.

## Look here to
- How do I calculate the necessary `PrefabOverrideSet` to turn a prefab into an instance?
- Where is the logic to apply calculated overrides to transform prefab objects into instance objects?
- How can I check if a prefab has changed by comparing its content hash?
- What are the specific rules for ignoring transform data during the override computation?

## Not here
- The definition of `JsonSerializedData` is in [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The specific entity/behaviour IDs used for skipping comparison are defined internally (e.g., `ENTITY_SKIP`).

## How it works
### Computing the Override Set
1. Initialize `PrefabOverrides` to an empty set using `PrefabOverrides.empty()`.
2. Create a map (`instById`) from instance objects using `PrefabOverrides.idOf()` and a set (`prefabIds`) of prefab IDs.
3. Iterate over each `base` prefab object:
    a. Determine the `target` ID using `toPrefabId(id)` or falling back to `id`.
    b. If no matching instance (`inst`) is found for the prefab ID, record the target as removed in `result.removed`.
    c. If a match is found, perform object diffing between `base` and `inst` using `PrefabOverrides.diffObject()`, respecting transform handling based on `options.ignoreTransformOf`.
    d. Compare behaviours: iterate over base behaviours, check if they exist in the instance; if not, record removal in `result.removedBehaviours`.
    e. Iterate over instance behaviours; if they do not exist in the base, record addition in `result.addedBehaviours`.
    f. Aggregate all changes into `result.changes`.
4. Iterate over all instance objects; if an instance ID is not present in `prefabIds`, record it as added in `result.added`.

### Applying Overrides
1. If `overrides` is null or undefined, return the original `objects`.
2. Filter out objects marked for removal based on `overrides.removed` using the `mapId` function.
3. Apply behaviour removals: iterate `overrides.removedBehaviours` and filter the `behaviours` array in the resulting objects.
4. Apply behaviour additions: iterate `overrides.addedBehaviours` and append the new behaviour to the entity's `behaviours` array.
5. Apply data changes: iterate `overrides.changes` and use `PrefabOverrides.setPath()` to modify the entity object.
6. Handle added entities: Iterate `overrides.added`. For each, if it has a transform and its parent is not already tracked, set the parent to the `rootTransform` before adding it to the output list.

## Changing it
### Modifying the transform handling during computation
1. Locate `PrefabOverrides.compute()`.
2. Adjust the logic within the loop that checks `if (id === rootInstanceId && PrefabOverrides.isPlainObject(b.transform) && PrefabOverrides.isPlainObject(i.transform))`.
3. Update the transformation logic applied to `b.transform` and `i.transform` if the desired parent/child relationship needs to change when calculating the initial state.

### Changing how added entities are linked during application
1. Locate `PrefabOverrides.apply()`.
2. Modify the logic within the loop processing `overrides.added`.
3. Adjust the condition `if (copy.transform && copy.transform.parent && !transforms.has(copy.transform.parent) && rootTransform)` to change when a new entity's transform is automatically linked to the root.

## Contracts & pitfalls
- `PrefabOverrides.idOf()` must reliably extract a string ID (UUID or `_UUID`) from `JsonSerializedData` objects for correct mapping.
- `PrefabOverrides.compute()` relies on `toPrefabId` correctly mapping instance IDs back to their original prefab IDs.
- `PrefabOverrides.apply()` assumes `mapId` is a bijective mapping for the scope of the operation.
- `PrefabOverrides.diffObject` uses `PrefabOverrides.equal()` for comparison; if `equal` is insufficient for complex types, overrides may be missed.
- `PrefabOverrides.setPath` has specific logic for modifying behaviours within the `behaviours` array, which must be respected when changing paths.

## Configuration
No configuration.
