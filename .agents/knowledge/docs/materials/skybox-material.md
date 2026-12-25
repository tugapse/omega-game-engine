# SkyboxMaterial (`src/materials/skybox-material.ts`)

This file defines the `SkyboxMaterial` class, which extends `CubemapMaterial` to provide procedural parameters for rendering skybox effects, including colors and atmospheric properties.

## Look here to
- How do I modify the default sky color or horizon color for a skybox?
- Where is the logic to load `SkyboxMaterial` properties from a saved JSON file?
- What are the default values for `turbidity` or `airDensity` when a new `SkyboxMaterial` is instantiated?
- How do I override the base `CubemapMaterial` serialization/deserialization process for skybox-specific fields?

## Not here
- The base implementation of material loading/saving is handled by `CubemapMaterial` (which is inherited).
- Engine initialization or overall application flow is managed in `engine.ts`.

## How it works
### Instantiating a new SkyboxMaterial
1. An instance of `SkyboxMaterial` is created, inheriting from `CubemapMaterial`.
2. Default procedural properties (`skyColor`, `horizonColor`, `groundColor`, `exponent`, `atmosphere`, `turbidity`, etc.) are initialized using their defined defaults.

### Serializing SkyboxMaterial to JSON
1. `toJsonObject()` is called, which first calls `super.toJsonObject()` to include base material data.
2. It then explicitly merges all `SkyboxMaterial` specific properties (`horizonColor`, `skyColor`, `groundColor`, `exponent`, `atmosphere`, `turbidity`, etc.) into the resulting `JsonSerializedData`.

### Deserializing SkyboxMaterial from JSON
1. `fromJson(jsonObject)` is called, which first executes `super.fromJson(jsonObject)` to load base material data.
2. It then explicitly reconstructs the skybox properties: `horizonColor`, `skyColor`, and `groundColor` are recreated using `Color.createFromJsonData`.
3. Scalar properties like `exponent` and `atmosphere` are set, using fallbacks for `exponent` if the key is missing.
4. All other range/color properties are iterated over, and `fromJson` is called on the respective property object if the key exists in `jsonObject`.

## Changing it
### Adjusting default atmospheric appearance
1. Modify the initial values of `skyColor`, `horizonColor`, or `groundColor` in the class definition.
2. If the change affects serialization, ensure the corresponding `toJsonObject` entry is correct (it currently is).

### Changing how atmospheric properties are loaded from disk
1. Modify the logic within `fromJson(jsonObject)` to change how properties like `exponent` are handled (e.g., changing the fallback from `this.exponent` to a hardcoded value).
2. Ensure the corresponding property type (e.g., `NumberRange`) has a compatible `fromJson` method.

## Contracts & pitfalls
- The `SkyboxMaterial` relies on `CubemapMaterial` correctly handling its base serialization/deserialization via `super.toJsonObject()` and `super.fromJson()`.
- When deserializing, if `jsonObject['exponent']` is missing, the instance retains its default value of `0.6`.
- The `atmosphere` flag defaults to `false` unless explicitly set in the JSON, and the deserialization uses `!!jsonObject['atmosphere']` to ensure a boolean result.
- All properties that are `NumberRange` objects must have a functional `fromJson` method to correctly load their min/max/current values from the JSON structure.

## Configuration
No configuration.
