# LitMaterial (`src/materials/lit-material.ts`)

This file defines the `LitMaterial` class, which extends `UnlitMaterial` and manages properties for materials that respond to lighting, including roughness, metallic, and normal mapping.

## Look here to
- How do I modify the default values for `specularTex`, `roughnessTex`, `aoTex`, or `emissiveTex`?
- Where is the definition for the material properties exposed in the inspector?
- How should I handle loading extra texture maps when deserializing a saved material?
- What are the default texture URIs used for empty extra map slots?

## Not here
- The base implementation of material serialization/deserialization is in `UnlitMaterial` (inherited).
- The definition of the texture types and their serialization logic is in [textures/texture.md](/textures/texture.md).
- The definition of the inspector structure is in [core/inspector/inspector-spec.md](/core/inspector/inspector-spec.md).

## How it works
### Instantiating LitMaterial
1. `LitMaterial` is instantiated via `LitMaterial.instanciate()`.
2. The constructor calls `super()` to initialize the parent class.

### Serializing LitMaterial state
1. `toJsonObject()` is called, which first calls `super.toJsonObject()`.
2. It then explicitly adds `specularStrength`, `roughness`, `normalMapStrength`, `reflection`, and `metallic` to the resulting JSON.
3. It calls `extraMapsToJson()` to serialize any non-default extra texture maps.

### Deserializing LitMaterial state
1. `fromJson(jsonObject)` is called, which first calls `super.fromJson(jsonObject)`.
2. It checks for `normalTex` in the JSON; if present, it fetches the texture via `Resources.for().getTexture(url)` and calls `fromJson` on it.
3. It calls `extraMapsFromJson(jsonObject)` to load all extra maps.
4. Finally, it applies scalar properties (`specularStrength`, `roughness`, etc.) from the JSON, falling back to the instance defaults if the key is missing (`?? this.property`).

### Loading Extra Maps
1. `extraMapsFromJson(jsonObject)` iterates over keys defined in `LitMaterial.extraMapKeys()`.
2. If a texture JSON object exists and its URL is not a default value, it fetches the texture using `Resources.for().getTexture(json.url)`.
3. The fetched texture is updated using `tex.fromJson(json)`, and the instance property is set.

## Changing it
### Adjusting Inspector Property Ranges
1. Modify the `fields` object within `LitMaterial.inspector` to change `min`, `max`, `step`, or `tooltip` for properties like `roughness` or `metallic`.
2. Ensure the `header` and `order` remain consistent if this change affects UI layout.

### Changing Default Extra Map Textures
1. Update the `BuiltinTextures.white` or `BuiltinTextures.black` references within `LitMaterial.EXTRA_MAP_DEFAULTS`.
2. If the default texture itself needs changing, update the source in [core/resources/builtin-textures.ts](/core/resources/builtin-textures.md).

### Modifying Serialization Logic
1. To include a new property in serialization, add it to the `toJsonObject()` return object.
2. To handle deserialization for that new property, add logic to `fromJson(jsonObject)` using the `??` operator against the current instance value.

## Contracts & pitfalls
- The `LitMaterial` relies on `UnlitMaterial` for base serialization/deserialization logic.
- When deserializing, if a scalar property is missing from the JSON, the instance's current default value is retained.
- Textures are loaded asynchronously via `Resources.for().getTexture()`; ensure calling code handles the `Promise` returned by `extraMapsFromJson`.
- The `destroy()` method must be called to clean up `normalTex` if it was loaded.
- `LitExtraMap` keys must match the keys defined in `LitMaterial.EXTRA_MAP_DEFAULTS` for serialization/deserialization to work correctly.

## Configuration
No configuration.
