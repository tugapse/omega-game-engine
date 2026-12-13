# PrefabOverrideSet (`src/prefab/prefab-overrides.ts`)

This file defines the structure and logic for calculating and applying overrides when an instance of a prefab differs from the original prefab definition.

## Look here to
- determine the structure of `PrefabOverrideSet` for instance/prefab differences.
- find the function to calculate the differences between prefab and instance data (`computeOverrides`).
- see how to apply calculated overrides back onto prefab objects (`applyOverrides`).
- check the logic for identifying entity or behaviour IDs (`idOf`).
- understand how to generate a stable hash representing prefab content (`prefabContentHash`).

## Not here
- The definition of `JsonSerializedData`: See [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The specific logic for entity/behaviour modification paths: See `setPath` function logic.

## How it works
### Calculating Overrides
1. `computeOverrides` initializes an empty `PrefabOverrideSet`.
2. It maps `instanceObjects` into `instById` for quick lookup.
3. It iterates through `prefabObjects`:
    a. For each prefab object, it finds the corresponding instance object using `toPrefabId`. If not found, the prefab object is marked as `removed`.
    b. `diffObject` compares the prefab object (`base`) against the instance object (`inst`) to populate `changes`.
    c. It compares behaviours: if an instance behaviour is not in the prefab's behaviours, it is added to `addedBehaviours`. If a prefab behaviour is missing in the instance, it is marked as `removedBehaviours`.
    d. The resulting changes are aggregated into the `PrefabOverrideSet`.
4. It iterates through `instanceObjects` to find any entities that exist in the instance but not in the prefab, adding them to `added`.

### Applying Overrides
1. `applyOverrides` first filters out any prefab objects marked as `removed` based on the `overrides.removed` list.
2. It processes `removedBehaviours` and `addedBehaviours` by modifying the entity's behaviour list in the filtered objects.
3. It iterates through `overrides.changes`, using `setPath` to modify specific fields within the entity objects.
4. It processes `overrides.added`: for each added entity, it checks if its parent exists in the current set of transforms; if not, it sets the parent to the `rootTransform` before adding it to the output list.

### Hashing Prefab Content
1. `prefabContentHash` serializes the entire `objects` array to JSON.
2. It calculates an FNV-1a hash over the resulting string.
3. The hash is returned as an 8-character hexadecimal string.

## Changing it
### Modifying the comparison logic for object equality
1. Adjust the `equal` function logic if floating-point comparison tolerance needs to change.
2. If array comparison logic needs to change (currently compares arrays as a whole), modify the array check within `equal`.
3. If the set of keys to ignore during comparison changes, update `ENTITY_SKIP` or `BEHAVIOUR_SKIP`.

### Changing how added entities are parented
1. Modify the logic inside `applyOverrides` where added entities are processed.
2. Change the condition: `if (copy.transform && copy.transform.parent && !transforms.has(copy.transform.parent) && rootTransform)` to alter the fallback parenting behavior.
3. Ensure the `rootTransform` is correctly identified as the first element's transform in `out`.

## Contracts & pitfalls
- `toPrefabId` must correctly map instance IDs back to their corresponding prefab IDs for `computeOverrides` to function correctly.
- `idOf` must reliably extract the unique identifier (`uuid` or `_uuid`) from any `JsonSerializedData` object.
- `applyOverrides` assumes that if an entity is targeted for change, it exists in the filtered `objects` list (or the change will be silently ignored).
- The `rootInstanceId` provided to `computeOverrides` is critical for correctly handling transform overrides for the root entity.

## Configuration
No configuration.
