# PrefabOverrideSet (`src/prefab/prefab-overrides.ts`)

This file defines the structure and logic for calculating and applying overrides that transform a base prefab definition into a specific instance configuration.

## Look here to
- How do I calculate the necessary overrides to turn a prefab into an instance?
- Where is the logic for determining which entities have been added or removed during instantiation?
- How can I apply a set of overrides to a prefab structure to generate an instance?
- What is the mechanism for detecting if a prefab's content has changed?
- How do I check if a value is a plain object for deep comparison?

## Not here
- The definition of `JsonSerializedData`: found in [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The specific implementation of entity/behaviour IDs: relies on `idOf` utility function.

## How it works
### Computing Overrides
1. Initialize `result` using `emptyOverrides()`.
2. Map `instanceObjects` into `instById` for quick lookup.
3. Iterate through each `base` object in `prefabObjects`.
4. Determine the `target` ID using `toPrefabId` or falling back to the base ID.
5. Check if an instance `inst` exists for the base ID; if not, record the target as `removed` and continue.
6. Perform structural comparison using `diffObject(b, i, [], ENTITY_SKIP, changes)` to populate `changes`.
7. Compare behaviours: iterate through base behaviours, check for existence in instance behaviours; if missing, record in `removedBehaviours`.
8. Iterate through instance behaviours; if not present in base behaviours, record in `addedBehaviours`.
9. Aggregate all findings into the `result` set.
10. After iterating prefabs, iterate `instanceObjects` again; any instance not found in `prefabIds` is added to `result.added`.

### Applying Overrides
1. If `overrides` is null/undefined, return the original `objects`.
2. Filter `objects` to exclude those listed in `overrides.removed` using the `mapId` function.
3. Apply behaviour removals: iterate `overrides.removedBehaviours` and filter the corresponding entity's behaviours in the resulting objects.
4. Apply behaviour additions: iterate `overrides.addedBehaviours` and append the new behaviour to the corresponding entity's behaviours.
5. Apply data changes: iterate `overrides.changes` and use `setPath` to modify the entity's data.
6. Process added entities: iterate `overrides.added`, copy each, and adjust parent transforms if necessary before appending to the output list.

## Changing it
### Modifying the deep equality check
1. Modify the `equal(a, b)` function in `src/prefab/prefab-overrides.ts`.
2. Adjust the tolerance (`1e-6`) if floating-point comparisons need to be stricter or looser.
3. Ensure that the `isPlainObject` helper correctly identifies the types you intend to compare recursively.

### Changing which properties are ignored during diffing
1. Modify the `ENTITY_SKIP` or `BEHAVIOUR_SKIP` Sets in `src/prefab/prefab-overrides.ts`.
2. Add or remove keys from these sets to control which properties are skipped during `diffObject` comparisons.

## Contracts & pitfalls
- `idOf(json)` must reliably return a string ID for all entities/behaviours being processed, or the logic will fail when accessing `idOf(o)!`.
- `computeOverrides` relies on `toPrefabId` correctly mapping instance IDs back to prefab IDs for accurate tracking.
- `applyOverrides` assumes that the first object in the input `objects` array (`out[0]`) contains the root transform for establishing parent relationships during added entity processing.
- `setPath` has special logic for modifying behaviours within the `behaviours` array; ensure the `mapId` function correctly resolves the behaviour ID path segment.

## Configuration
No configuration.
