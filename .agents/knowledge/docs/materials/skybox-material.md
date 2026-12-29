# SkyboxMaterial (`src/materials/skybox-material.ts`)

This file defines the `SkyboxMaterial` class, which extends `CubemapMaterial` to manage procedural sky properties like colors, atmospheric effects, and panorama settings for rendering skyboxes.

## Look here to
- How do I change the default sky color or horizon color for a new skybox setup?
- Where is the logic to load `SkyboxMaterial` properties from a saved JSON object?
- What are the default values for atmospheric parameters like `turbidity` or `airDensity`?
- How can I override the default `exponent` when creating a `SkyboxMaterial` instance?

## Not here
- The base functionality of the material (e.g., texture mapping) is handled by `CubemapMaterial` ([./cubemap-material.md](/src/materials/cubemap-material.md)).
- The overall engine lifecycle or material registration is handled by `engine.ts` ([./engine.md](/src/engine.ts.md)).

## How it works
### Instantiation and Property Setting
1. An instance of `SkyboxMaterial` is created, inheriting from `CubemapMaterial`.
2. Default values are set for `skyColor`, `horizonColor`, `groundColor`, and `exponent`.
3. Procedural properties like `atmosphere`, `turbidity`, `airDensity`, `airColor`, `skyBrightness`, `nightColor`, `altitude`, `panorama`, `panoramaRotation`, and `panoramaExposure` are initialized with default values or ranges.

### Serialization (`toJsonObject`)
1. The method calls `super.toJsonObject()` to get base material data.
2. It then merges the base data with serialized versions of all specific `SkyboxMaterial` properties (`horizonColor`, `skyColor`, `groundColor`, `exponent`, `atmosphere`, and all `NumberRange`/`Color` properties).

### Deserialization (`fromJson`)
1. The method calls `super.fromJson(jsonObject)` to handle base material loading.
2. It then reconstructs specific properties: `horizonColor`, `skyColor`, and `groundColor` are created using `Color.createFromJsonData`.
3. `exponent` is loaded from `jsonObject` or falls back to the instance default.
4. `atmosphere` is set based on the boolean presence in `jsonObject`.
5. All other complex properties (`turbidity`, `airDensity`, etc.) are iterated over, and their respective `fromJson` methods are called if the key exists in `jsonObject`.

## Changing it
### Adjusting Default Atmospheric Behavior
1. Modify the default values for `turbidity`, `airDensity`, or `skyBrightness` directly on the properties within `SkyboxMaterial`.
2. If the change needs to be globally configurable, update the relevant configuration source (not present in this file).

### Implementing a Custom Sky Color Fallback
1. Modify the default value of `skyColor` in `SkyboxMaterial`.
2. If the change must be conditional based on runtime state, modify the `fromJson` logic to check for a specific flag before applying the default.

## Contracts & pitfalls
- `SkyboxMaterial` relies on `CubemapMaterial` for base serialization/deserialization.
- When deserializing, if `jsonObject['exponent']` is missing, the instance default (`0.6`) is used.
- The `atmosphere` property defaults to `false` unless explicitly set in the JSON data.
- All `NumberRange` properties must be correctly serialized/deserialized via their own `toJsonObject`/`fromJson` methods for data integrity.

## Configuration
No configuration.
