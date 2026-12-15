# SkyboxMaterial (`src/materials/skybox-material.ts`)

This file defines the `SkyboxMaterial` class, which extends `CubemapMaterial` to incorporate procedural properties like `skyColor`, `horizonColor`, `groundColor`, and `exponent` for rendering skybox effects.

## Look here to
- How do I modify the default values for `skyColor` or `horizonColor`?
- Where is the logic to serialize `SkyboxMaterial` properties to JSON?
- How is `SkyboxMaterial` instantiated from a saved JSON configuration?
- What is the base class (`CubemapMaterial`) that this material extends?

## Not here
- The core rendering pipeline logic: This material is a component used by the engine ([engine.md](/engine.md)).
- The definition of `Color` or `JsonSerializedData`: These types are imported from `../core` and `../interfaces` respectively.

## How it works
### Serialization Flow
1. `toJsonObject()` is called on an instance of `SkyboxMaterial`.
2. It first calls `super.toJsonObject()` to get the base material data.
3. It then merges this base data with serialized versions of `horizonColor`, `skyColor`, `groundColor`, and the `exponent`.

### Deserialization Flow
1. `fromJson(jsonObject)` is called on an instance.
2. It first calls `super.fromJson(jsonObject)` to initialize base material properties.
3. It then reconstructs `horizonColor`, `skyColor`, and `groundColor` using `Color.createFromJsonData` from the input `jsonObject`.
4. Finally, it sets `exponent` from `jsonObject['exponent']`, falling back to the instance default if the key is missing.

## Changing it
### Adjusting Default Sky Colors
1. Modify the initial values assigned to `skyColor`, `horizonColor`, or `groundColor` properties within `SkyboxMaterial`.
2. Ensure any consuming code that relies on these defaults is aware of the change.

### Modifying Serialization Behavior
1. If new properties need to be saved, add them to the `toJsonObject()` return object, ensuring they are serialized correctly.
2. Implement corresponding logic in `fromJson()` to deserialize the new property, potentially using `Color.createFromJsonData` or direct assignment.

## Contracts & pitfalls
- The `exponent` deserialization uses a fallback: `jsonObject['exponent'] || this.exponent`. If `jsonObject['exponent']` is present but falsy (e.g., 0), it will be used, otherwise the instance default is kept.
- `fromJson` relies on `Color.createFromJsonData` existing and functioning correctly for the three color properties.
- The class relies on `CubemapMaterial` providing a functional `super.fromJson()` and `super.toJsonObject()`.

## Configuration
No configuration.
