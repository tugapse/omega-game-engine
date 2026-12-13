# LitMaterial (`src/materials/lit-material.ts`)

This file defines the `LitMaterial` class, which extends `UnlitMaterial` to incorporate properties necessary for materials that respond to lighting, such as specular highlights and normal mapping.

## Look here to
- How to adjust the `specularStrength` or `roughness` of a lit material.
- Where to find the texture properties (`normalTex`, `specularTex`, etc.) for a lit material.
- How to serialize or deserialize a `LitMaterial` instance to/from a JSON structure.
- What needs to be done when destroying a `LitMaterial` instance to clean up textures.

## Not here
- The definition of `UnlitMaterial` or its base functionality ([materials/lit-material.ts](/materials/lit-material.md) inherits from it).
- The structure of the serialized data itself ([interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md)).
- The mechanism for loading textures ([textures/texture.ts](/textures/texture.md)).
- The resource management system ([core/resources/resources.ts](/core/resources/resources.md)).

## How it works
### Instantiating LitMaterial
1. Call `LitMaterial.instanciate()` to create a new instance.

### Serializing LitMaterial
1. Call `LitMaterial.toJsonObject()` on an instance.
2. This calls `super.toJsonObject()` to get base properties.
3. It then merges in `specularStrength`, `roughness`, `normalMapStrength`, and serializes `normalTex` if present.

### Deserializing LitMaterial
1. Call `LitMaterial.fromJson(jsonObject)` with a `JsonSerializedData` object.
2. It first calls `super.fromJson(jsonObject)`.
3. It checks if `jsonObject["normalTex"]` exists and has a `url`.
4. If true, it uses `Resources.for().getTexture(url)` to load the texture asynchronously.
5. It then calls `this.normalTex.fromJson(jsonObject['normalTex'])` to populate texture data.
6. Finally, it sets `this.roughness` and `this.normalMapStrength` from the JSON object.

### Destroying LitMaterial
1. Call `LitMaterial.destroy()` on an instance.
2. It calls `super.destroy()`.
3. If `this.normalTex` is present, it calls `this.normalTex.destroy()` to release resources.

## Changing it
### Modifying default material parameters
1. Change the default values for `specularStrength`, `roughness`, or `normalMapStrength` directly in the class definition.
2. If these defaults need to be loaded from configuration, update the `fromJson` method to read from the `jsonObject` instead of relying on the default initialization.

### Adding support for a new texture map (e.g., metallic)
1. Add a new optional texture property (e.g., `public metallicTex?: Texture;`) to `LitMaterial`.
2. Update `LitMaterial.toJsonObject()` to include the new texture and its serialized data.
3. Update `LitMaterial.fromJson()` to check for the new texture in the `jsonObject`, load it via `Resources.for().getTexture()`, and deserialize it.
4. Update `LitMaterial.destroy()` to call `.destroy()` on the new texture if it exists.

## Contracts & pitfalls
- `LitMaterial` relies on `UnlitMaterial` for base functionality; changes to the parent class may affect serialization/deserialization.
- The `fromJson` method assumes that if `jsonObject["normalTex"]?.url` exists, the texture can be successfully retrieved via `Resources.for().getTexture()`.
- The `destroy` method explicitly cleans up `normalTex`; any other texture properties added must also be explicitly destroyed here.
- The `roughness` and `normalMapStrength` are set directly from the JSON object in `fromJson` and must match the expected structure from the serialization process.

## Configuration
No configuration.
