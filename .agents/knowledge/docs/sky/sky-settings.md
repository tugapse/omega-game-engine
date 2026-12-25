# SkySettings (`src/sky/sky-settings.ts`)

This file defines the structure and serialization logic for saving and loading the components (sun, moon, clouds, stars) of a sky configuration.

## Look here to
- How to serialize the `SkyParts` structure into `JsonSerializedData`.
- How to deserialize `JsonSerializedData` back into the `SkyParts` structure, handling `Color` and `Vector3` reconstruction.
- What the `SkyParts` interface contains for sun, moon, clouds, and stars.
- How to convert complex types like `Color` and `Vector3` into plain serializable arrays.

## Not here
- The definition of `Color` serialization details: see [core/color.md](/core/color.md).
- The definition of `Vector3` serialization details: see [core/vector.md](/core/vector.md).
- The structure of the serialized data container: see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).

## How it works
### Serializing SkyParts to JSON
1. Iterate over the predefined parts (`PARTS`: 'sun', 'moon', 'clouds', 'stars').
2. For each part, initialize a group within the resulting `JsonSerializedData`.
3. Iterate over the entries of the input `SkyParts` for that part.
4. Use `SkySettings.plain()` to convert the value (e.g., `Color` or `Vector3`) into a serializable format.
5. Assign the plain value to the corresponding key in the JSON group.

### Reading JSON back into SkyParts
1. Iterate over the predefined parts (`PARTS`).
2. Retrieve the target group from `parts` and the saved group from `json`.
3. Iterate over the entries in the saved group (defaulting to empty if `json` or the part is missing).
4. Check the type of the saved value:
    - If it's an array and the target is `Color`, reconstruct a `Color` instance.
    - If it's an array and the target is `Vector3`, reconstruct and set the `Vector3` instance.
    - If the types match and the value is not an object, assign the value directly.

## Changing it
### Modifying the parts included in serialization
1. Update the `PARTS` array constant in `src/sky/sky-settings.ts` to include or exclude a sky component.
2. Update the `SkyParts` interface in `src/sky/sky-settings.ts` to reflect the new component structure.
3. Update the logic within `SkySettings.toJson` and `SkySettings.read` to handle the new part name consistently.

## Contracts & pitfalls
- The `SkySettings.read` method assumes that if a saved value is an array, it must correspond to either a `Color` (4 elements) or a `Vector3` (3 elements) based on the type of the existing value in `parts`.
- `SkySettings.plain` relies on `Color` being an instance of `Color` and `Vector3` being an instance of `Vector3` to correctly serialize them.
- The deserialization logic in `SkySettings.read` will only restore values if the type of the saved value matches the type of the current value in `parts` (e.g., only restoring a number if the target is a number).

## Configuration
No configuration.
