# LitMaterial (`src/materials/lit-material.ts`)

This file defines the `LitMaterial` class, which extends `UnlitMaterial` and manages properties necessary for materials that respond to lighting, such as roughness, metallic values, and texture maps.

## Look here to
- How to modify the inspector fields for `roughness`, `metallic`, or `reflection` in `LitMaterial`.
- Where to find the default built-in textures used for extra map slots in `LitMaterial.EXTRA_MAP_DEFAULTS`.
- How to implement custom serialization/deserialization logic for `LitMaterial` properties.
- What happens when loading an older file that stores extra maps alongside the material.

## Not here
- The definition of `UnlitMaterial` or its base serialization methods (see `UnlitMaterial` or `interfaces/json-serialized-data.md`).
- The implementation details of texture loading or resource management (see `core/resources/resources.md` or `textures/texture.md`).
- The structure of the inspector definition itself (see `core/inspector/inspector-spec.md`).

## How it works
### Instantiating LitMaterial
1. An instance is created via `LitMaterial.instanciate()`.
2. The base `UnlitMaterial` constructor is called.

### Serializing LitMaterial State
1. `toJsonObject()` is called, which first calls `super.toJsonObject()`.
2. It then manually adds `normalTex`, `specularStrength`, `roughness`, `normalMapStrength`, `reflection`, and `metallic` to the resulting JSON.
3. `extraMapsToJson()` iterates over `LitMaterial.extraMapKeys()`. For each key, it checks if the associated texture exists and if its URI is not one of the defaults defined in `LitMaterial.EXTRA_MAP_DEFAULTS`. If both are true, the texture's JSON representation is added to the output.

### Deserializing LitMaterial State
1. `fromJson(jsonObject)` is called, which first calls `super.fromJson(jsonObject)`.
2. It checks for `normalTex` in the JSON; if present and having a URL, it fetches the texture using `Resources.for().getTexture(url)` and calls `fromJson` on it.
3. `extraMapsFromJson(jsonObject)` is called, which iterates over `LitMaterial.extraMapKeys()`. For each key, it checks the JSON object for the key. If a URL exists and is not a default, it fetches the texture via `Resources.for().getTexture(url)`, calls `fromJson` on it, and assigns it to the material property.
4. Finally, the scalar properties (`specularStrength`, `roughness`, etc.) are set using the nullish coalescing operator (`??`) to preserve the existing value if the JSON value is missing.

## Changing it
### Adjusting Surface Property Ranges in Inspector
1. Modify the `fields` object within `LitMaterial.inspector` in `src/materials/lit-material.ts`.
2. Update the `range` object (min, max, step) for the desired property (e.g., `roughness`).
3. Ensure the corresponding property in the class definition (`public roughness: number = 0.01;`) aligns with the expected input type.

### Adding a New Extra Map Slot
1. Define a new key in `LitExtraMap` type.
2. Add the new key to `LitMaterial.EXTRA_MAP_DEFAULTS` in `src/materials/lit-material.ts`, assigning it a default texture from `BuiltinTextures`.
3. Update `LitMaterial.extraMapKeys()` to include the new key.
4. Update `toJsonObject` and `extraMapsToJson` logic to handle the new key's serialization/deserialization path.

## Contracts & pitfalls
- Scalar properties (`roughness`, `metallic`, etc.) default to specific values (e.g., `roughness` defaults to `0.01`). If `fromJson` receives no value for these, the default is kept.
- Textures are loaded asynchronously via `Resources.for().getTexture(url)` during deserialization; ensure the resource system is available.
- The `extraMapsToJson` logic explicitly skips saving textures whose URI matches the default values in `LitMaterial.EXTRA_MAP_DEFAULTS`.
- The `destroy()` method must be called to clean up associated textures (`normalTex.destroy()`).

## Configuration
No configuration.
