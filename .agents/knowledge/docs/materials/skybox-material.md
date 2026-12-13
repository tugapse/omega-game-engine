# SkyboxMaterial (`src/materials/skybox-material.ts`)

This file defines the `SkyboxMaterial` class, which extends `CubemapMaterial` and adds specific procedural color properties for defining skybox appearance.

## Look here to
- How to modify the default sky, horizon, or ground colors for a skybox material.
- Where to find the `exponent` property used in skybox rendering logic.
- How to serialize or deserialize a `SkyboxMaterial` instance to/from JSON.

## Not here
- The core definition of `CubemapMaterial` or its base serialization logic ([./cubemap-material.md](/src/materials/cubemap-material.md)).
- The definition of the `Color` structure ([../core](/src/core.md)).
- The definition of the `JsonSerializedData` interface ([../interfaces](/src/interfaces.md)).

## How it works
### Instantiating and Serializing SkyboxMaterial
1. An instance of `SkyboxMaterial` is created, inheriting base properties from `CubemapMaterial`.
2. The `toJsonObject` method is called, which first calls `super.toJsonObject()` and then explicitly adds `horizonColor`, `skyColor`, `groundColor`, and `exponent` to the resulting JSON structure.
3. The `fromJson` method is called, which first calls `super.fromJson(jsonObject)` to handle base properties.
4. It then reconstructs `horizonColor`, `skyColor`, and `groundColor` using `Color.createFromJsonData` from the input `jsonObject`.
5. Finally, it sets `exponent` from `jsonObject['exponent']`, falling back to the instance's default value if the key is missing.

## Changing it
### Adjusting Default Colors
1. Modify the initial values assigned to `skyColor`, `horizonColor`, or `groundColor` public properties in `SkyboxMaterial`.
2. Ensure the corresponding `Color` objects are correctly instantiated if custom logic is needed during initialization.

### Changing Serialization Behavior
1. To change how `exponent` is handled during deserialization, modify the line `this.exponent = jsonObject['exponent'] || this.exponent;` in `fromJson`.
2. If a new color property needs to be saved, add the property to the class, and update both `toJsonObject` and `fromJson` to include serialization/deserialization logic for that property.

## Contracts & pitfalls
- `SkyboxMaterial` relies on `CubemapMaterial` correctly handling its base properties during serialization/deserialization.
- `fromJson` assumes that if `horizonColor`, `skyColor`, or `groundColor` exist in `jsonObject`, they conform to the structure expected by `Color.createFromJsonData`.
- The `exponent` defaults to `0.6` if not provided during deserialization.

## Configuration
No configuration.
