# JsonSerializable (`src/core/json-serializable.ts`)

This class provides an abstract base implementation for objects that can be converted to and from a structured JSON format, managing metadata like class name and UUID during serialization.

## Look here to
- implement serialization/deserialization for a new custom class inheriting from `JsonSerializable`
- understand how properties are recursively traversed during `serializeAutomatically`
- find the default keys ignored during serialization (`_serializationIgnoreKeys`)
- determine the required structure for the input `JsonSerializedData` object

## Not here
- The definition of `JsonSerializedData`: see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- Specific logic for how derived classes handle their own properties: this is implemented in the subclass's `fromJson` method.

## How it works
### Serialization Flow
1. An instance calls `serializeAutomatically()` to generate a `JsonSerializedData`.
2. It iterates over object keys, skipping those in `_serializationIgnoreKeys`.
3. For each value, `loopAndSaveProperties` is called to handle primitives, objects with `toJsonObject`, or plain objects recursively.
4. The resulting data is merged with base information (`type`, `name`, `className`, `uuid`).

### Deserialization Flow
1. An instance calls `deserializeAutomatically(jsonObject)` (usually after a subclass calls `super.fromJson`).
2. It creates a copy of `jsonObject` and removes base/ignored keys.
3. `populateProperties` iterates over the source JSON keys.
4. If the target property has a `fromJson` method, it calls that method; otherwise, it recurses for plain objects or assigns primitives directly.

## Changing it
### Adding a new property to ignore during serialization
1. Add the property name to the `_serializationIgnoreKeys` array within the `JsonSerializable` constructor.
2. Ensure the property is not needed for deserialization if it's being ignored.

### Customizing serialization for a specific property
1. Override `serializeAutomatically` in the subclass to manually control which properties are included or how they are transformed before calling the base implementation.

## Contracts & pitfalls
- Derived classes must implement `fromJson(jsonObject: JsonSerializedData)` to handle their specific deserialization logic.
- The base class assumes that if a property on the target instance has a `fromJson` method, it is capable of handling the incoming JSON structure.
- `loopAndSaveProperties` returns `undefined` for types it cannot serialize (e.g., functions), causing them to be omitted from the final JSON.
- `deserializeAutomatically` relies on the subclass calling `super.fromJson` first to set up context before population occurs.

## Configuration
No configuration.
