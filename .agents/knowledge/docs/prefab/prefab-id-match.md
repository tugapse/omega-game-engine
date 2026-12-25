# PrefabIdMatch (`src/prefab/prefab-id-match.ts`)

This file provides static utility methods for determining object identity across different instances of prefabs by matching their spatial "place" rather than their unique IDs.

## Look here to
- How to determine the spatial "place" for every entity, transform, and behaviour within a set of prefab objects.
- How to map IDs from an older prefab structure to corresponding IDs in a newer prefab structure.
- How to update `PrefabOverrideSet` references when a prefab is replaced by a newer version.
- What the `PrefabIdMatch.places` function uses as the root identifier for path calculation.

## Not here
- The definition of `JsonSerializedData` structure: see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The definition of `PrefabOverrideSet`: see [prefab/prefab-overrides.md](/prefab/prefab-overrides.md).
- The definition of `PrefabData` or `Prefabs` utility functions: see [prefab/prefab.md](/prefab/prefab.md).

## How it works
### Calculating object places
1. Iterate through `objects` to populate `byTransform` map using `o['transform'].uuid`.
2. Use the recursive helper `pathOf` to traverse object hierarchy, building a path string based on entity names and parent transforms, respecting a depth limit of 1000.
3. Iterate through `objects` again:
    a. Calculate the base path using `pathOf(o)`.
    b. Determine the final `place` string, appending `[n]` for siblings sharing the same base path.
    c. Map the object's ID (`PrefabIdMatch.idOf(o)`) to `e:place`.
    d. Map the transform's UUID to `t:place` if present.
    e. For each behaviour, map its UUID to `b:place:kind:k` if present.
4. Return the final `places` Map.

### Matching IDs between two sets
1. Construct `byPlace` map from the `to` set, mapping place string to ID.
2. Iterate through the `from` set's ID/place pairs.
3. If a matching place exists in `byPlace`, record the `from` ID mapped to the `to` ID in the result map.

### Keeping IDs during prefab replacement
1. Calculate the place maps for both `next` and `previous` prefabs using `PrefabIdMatch.places`.
2. Use `PrefabIdMatch.match` to get the ID mapping from `next` to `previous` locations.
3. Call `Prefabs.remapIds` on `next.objects`, using the ID mapping to replace old IDs with new ones where a match exists.
4. Update `next.root` using the ID mapping for the root.

### Remapping overrides
1. Recursively traverse the `overrides` structure using the `copy` function.
2. If a string value matches an ID in the provided `ids` map, replace it with the corresponding new ID; otherwise, keep the value.

## Changing it
### Modifying how object placement is calculated
1. Modify the `pathOf` function within `PrefabIdMatch.places` to alter how path segments are constructed (e.g., change name inclusion or depth checks).
2. If the logic relies on a specific structure in `JsonSerializedData`, ensure that the structure remains consistent with [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).

### Altering the ID matching logic
1. Adjust the logic within `PrefabIdMatch.match` if the definition of a "match" needs to change (e.g., matching on a property other than place).

## Contracts & pitfalls
- `PrefabIdMatch.places` assumes that `objects` are ordered such that parents appear before children for correct path construction.
- The `pathOf` function has a hardcoded depth limit of 1000 to prevent infinite recursion.
- `PrefabIdMatch.idOf` accepts both `uuid` and `_uuid` as potential ID fields.
- `PrefabIdMatch.keepIds` relies on `Prefabs.remapIds` to correctly handle the object remapping after ID resolution.

## Configuration
No configuration.
