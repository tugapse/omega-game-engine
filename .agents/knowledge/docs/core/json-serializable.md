# JsonSerializable (`src/core/json-serializable.ts`)

This class provides a base implementation for objects that need to be converted to and from a JSON structure, managing class identity, UUIDs, and recursive serialization/deserialization logic.

## Look here to
- How to implement serialization/deserialization for a custom class inheriting from `JsonSerializable`.
- Where to find the default list of properties that should be ignored during serialization (`_serializationIgnoreKeys`).
- How to handle references to other entities during the serialization process (`EntityRefs.save` and `EntityRefs.waitingFor`).
- What the base metadata structure (`JsonSerializedData`) contains when an object is serialized.

## Not here
- The definition of the `JsonSerializedData` interface: see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The logic for entity reference resolution: see [core/entity-refs.ts](/core/entity-refs.md) (implied by `EntityRefs`).
- Specific logic for primitive types (string, number, boolean): handled within `loopAndSaveProperties`.

## How it works
### Serializing an instance
1. The instance calls `serializeAutomatically()`.
2. It iterates over all instance keys, skipping those in `_serializationIgnoreKeys`.
3. For each value, it checks if it's a null/undefined reference using `EntityRefs.waitingFor(this, key)`.
4. If waiting, it uses `{ $entity: waiting }`; otherwise, it calls `loopAndSaveProperties(value)` to recursively serialize the value.
5. The final result merges the collected properties with the base metadata obtained from `getBaseJsonInfo()`.

### Deserializing an instance
1. The derived class must call `super.fromJson(jsonObject)` to handle its specific properties.
2. The instance calls `deserializeAutomatically(jsonObject)`.
3. `deserializeAutomatically` strips base keys and ignored keys from the input `jsonObject` to create `dataToPopulate`.
4. `populateProperties(this, dataToPopulate)` iterates over the data.
5. If a source value is an entity reference (`EntityRefs.isSaved`), it sets the target property to `null` and registers a wait using `EntityRefs.wait`.
6. If the target property has a `fromJson` method, it calls that method to deserialize the property.
7. Otherwise, it handles primitives or recurses into nested plain objects.

## Changing it
### Implementing custom deserialization for a property
1. Ensure the property on the inheriting class has a `fromJson` method matching the expected structure.
2. In the subclass's `fromJson(jsonObject)`, ensure `super.fromJson(jsonObject)` is called first.
3. The `deserializeAutomatically` flow will detect the `fromJson` method and call it with the relevant data from the source JSON.

### Modifying serialization exclusion rules
1. Update the `_serializationIgnoreKeys` array within the `JsonSerializable` constructor.
2. Ensure any property being ignored is not critical for runtime functionality outside of serialization.

## Contracts & pitfalls
- The derived class *must* override `fromJson(jsonObject)` to handle its specific properties, as `deserializeAutomatically` only handles base metadata and delegates complex property filling.
- `EntityRefs.isEntity(value)` must correctly identify entity objects for reference saving during serialization.
- `loopAndSaveProperties` returns `undefined` for types it cannot serialize (e.g., functions), which are then filtered out in `serializeAutomatically`.
- The `populateProperties` logic assumes that if a target property exists and is an object, it is either a plain object or has a `fromJson` method; complex array handling is noted as a potential gap.

## Configuration
No configuration.
