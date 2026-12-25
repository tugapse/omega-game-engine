# SavedFields (`src/core/saved-fields.ts`)

This file provides static methods to serialize named fields from an object into a `JsonSerializedData` structure and deserialize them back into the original object.

## Look here to
- How to serialize an object's specific fields into a structured data format.
- How to deserialize fields from `JsonSerializedData` back into an object, preserving existing values.
- What to do when a field's value has a `toJsonObject` or `fromJson` method.
- How to handle complex objects (like `{ x, y }`) during serialization/deserialization.

## Not here
- The definition of `JsonSerializedData`: found in [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The specific types of data being saved: these are determined by the objects passed into `write` and `read`.

## How it works
### Writing fields to JSON
1. Iterate over the provided `keys`.
2. For each `key`, retrieve the `value` from the `from` object.
3. If `value` has a `toJsonObject` function, call it and assign the result to `json[key]`.
4. Otherwise, if `value` is an object, deep copy it using `JSON.parse(JSON.stringify(value))` and assign it to `json[key]`.
5. If neither of the above, assign the `value` directly to `json[key]`.
6. Return the modified `json`.

### Reading fields from JSON
1. Iterate over the provided `keys`.
2. For each `key`, retrieve the `value` from the `json` data.
3. If `value` is `undefined` or `null`, skip the key.
4. If the corresponding field in `into` has a `fromJson` function, call it with the `value`.
5. If `value` is an array, deep copy it and assign it to `fields[key]`.
6. If `value` is an object, merge it into the existing field value in `into` (or an empty object if none exists) and assign it back.
7. Otherwise, assign the `value` directly to `fields[key]`.

## Changing it
### Modifying serialization logic for custom types
1. Locate the `SavedFields.write` method.
2. Adjust the condition checking for `typeof value?.toJsonObject === 'function'` to include new serialization logic or types.
3. Ensure the fallback logic handles the new type correctly, potentially adding a specific serialization path before the generic object handling.

### Changing deserialization merge behavior
1. Locate the `SavedFields.read` method.
2. Modify the logic within the `else if (typeof value === 'object')` block to change how new values merge with existing ones in `fields[key]`.
3. Update any calling code that relies on the existing merge behavior if the merge strategy is fundamentally altered.

## Contracts & pitfalls
- The `write` method assumes that if a field does not have a `toJsonObject` method, it should be treated as a primitive or a standard JSON-serializable object.
- The `read` method assumes that if a field in `json` is an object, it should be merged with the existing object in `into` if one exists; if not, it starts with a new object.
- The `read` method explicitly skips keys where the value in `json` is `undefined` or `null`.
- Deep copying is used for non-custom objects during both writing and reading to ensure immutability of the source/target objects during the operation.

## Configuration
No configuration.
