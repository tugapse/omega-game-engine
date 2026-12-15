# JsonSerializable (`src/core/json-serializable.ts`)

This class provides a base implementation for objects that need to be converted to and from a JSON structure, managing class identity and instance UUIDs automatically.

## Look here to
- How to implement serialization/deserialization for a custom class inheriting from `JsonSerializable`.
- Where to find the logic for recursively traversing and serializing nested objects.
- How to ensure specific properties are excluded from the serialization process (e.g., `scene`, `parent`).
- What the base metadata structure (`type`, `name`, `className`, `uuid`) looks like upon serialization.

## Not here
- The definition of the data structure used for serialization: see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- Specific logic for how derived classes handle their own properties: this is implemented in the subclass's `fromJson` method.

## How it works
### Creating an instance
1. An instance is created by calling `new JsonSerializable(className)`, which requires a `className` string.
2. The constructor sets the internal `_className`, generates a unique `_uuid` using `uuidV4()`, and initializes `_serializationIgnoreKeys`.

### Serializing the instance (`serializeAutomatically`)
1. The process iterates over all instance properties, skipping those listed in `_serializationIgnoreKeys`.
2. For each property value, `loopAndSaveProperties` is called to determine its serializable form.
3. `loopAndSaveProperties` handles primitives directly, calls `toJsonObject()` if the value has that method, or recursively processes plain objects.
4. The resulting data is merged with the base metadata obtained from `getBaseJsonInfo()` to form the final `JsonSerializedData`.

### Deserializing the instance (`deserializeAutomatically`)
1. `deserializeAutomatically` first creates a copy of the input `jsonObject` and removes the base keys (`type`, `name`, `className`, `uuid`) and ignored keys.
2. It then calls `populateProperties` to fill the instance's properties from the cleaned data.
3. `populateProperties` iterates over the source keys, assigning primitives directly, or calling `targetProperty.fromJson(sourceValue)` if the target property has a `fromJson` method.
4. For nested plain objects, `populateProperties` recurses into the target and source objects.

## Changing it
### Adding a new property to ignore during serialization
1. Modify the `_serializationIgnoreKeys` array within the `JsonSerializable` constructor to include the new property name.

### Customizing serialization for a specific property
1. Ensure the property on the derived class implements a `toJsonObject()` method that returns the desired serialized form.
2. If the property is a complex object, ensure it is handled correctly by `loopAndSaveProperties` (e.g., by having its own `toJsonObject` method).

## Contracts & pitfalls
- The constructor strictly requires a `className` string; otherwise, it throws an Error.
- `_serializationIgnoreKeys` currently includes `'_serializationIgnoreKeys'`, `'scene'`, and `'parent'`; adding new keys here prevents them from being serialized.
- `loopAndSaveProperties` returns `undefined` for types it cannot serialize (like functions), and these are omitted from the final JSON.
- `deserializeAutomatically` relies on the derived class having a `fromJson` method to correctly hydrate properties that require custom deserialization logic.
- `populateProperties` assumes that if a target property is an object without a `fromJson` method, it is a Plain Old Data (POD) object that can be recursively populated.

## Configuration
No configuration.
