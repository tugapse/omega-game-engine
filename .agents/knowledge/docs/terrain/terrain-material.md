# TerrainMaterial (`src/terrain/terrain-material.ts`)

This file defines the `TerrainMaterial` class, which encapsulates the visual properties, texture layers, and blending rules for terrain rendering within a WebGL context.

## Look here to
- How do I update the blending logic between terrain layers?
- Where is the logic to generate or retrieve the texture arrays for a specific WebGL context?
- What properties control the visual appearance like `heightBlend` or `triplanar`?
- How should I modify the texture loading process for a specific layer URI?
- Where is the caching mechanism for `GroundTexture` instances based on layer kind and size?

## Not here
- The definition of `TerrainLayer` or the structure of `defaultLayers()` is in `./terrain-rules`.
- The implementation details of `LitMaterial` are in [materials/lit-material.md](/materials/lit-material.md).
- The serialization structure for the material is defined in [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The `TextureArray` class implementation is in [textures/texture-array.ts](/textures/texture-array.ts).

## How it works
### Initializing and Updating Material State
1. The `TerrainMaterial` instance is created, inheriting from `LitMaterial`.
2. The `changed(textures)` method is called when layers or textures are modified, incrementing `this.version` and optionally `this.textureVersion`.
3. The `uniforms()` method checks if `this.packed` is stale (i.e., `this.packed.version !== this.version`); if so, it calls `packLayerUniforms(this.layers)` to generate new shader uniforms and caches the result.
4. The `textures(gl)` method checks if the cached texture set (`this.arrays.get(gl)`) is valid (`t.version === this.textureVersion`); if not, it destroys old textures, creates new `TextureArray` instances for albedo and normal, iterates through `this.layers`, uses `cachedGroundTexture` to get base textures, sets the layers, and calls `generateMipmaps()`.

### Loading Textures from URIs
1. The `textures(gl)` method iterates over layers and checks for `layer.albedoUri` or `layer.normalUri`.
2. If a URI exists, it calls the asynchronous function `loadInto(array, i, uri)`.
3. `loadInto` checks for `document` existence, creates an `Image`, loads it, decodes it, draws it onto a canvas sized to `array.size`, extracts the image data, and sets it into the corresponding layer of the `TextureArray`, followed by generating mipmaps.

## Changing it
### Adjusting Layer Blending Behavior
1. Modify the `heightBlend` property on `TerrainMaterial` to change the influence of texture heights on layer blending.
2. If the change requires recalculating shader uniforms, ensure `this.changed()` is called, which will trigger a re-evaluation in `uniforms()`.

### Changing Texture Generation Logic
1. Modify the `cachedGroundTexture` function to alter how `GroundTexture` is created for a given `kind` and `size`.
2. If the texture generation logic changes, ensure that the `TerrainMaterial` instance is notified via `changed(true)` to invalidate cached textures and uniforms.

### Modifying Serialization Behavior
1. To change which properties are saved when serializing, modify the `toJsonObject()` method in `TerrainMaterial`.
2. If you change the structure of saved data, you must update the corresponding logic in `fromJson()` to correctly parse the incoming `JsonSerializedData`.

## Contracts & pitfalls
- The `TerrainMaterial` relies on `this.layers` being correctly populated before `uniforms()` or `textures()` is called to ensure correct shader data and texture generation.
- The `textureVersion` must be incremented whenever any texture-dependent property (like `layers` or `textureSize`) changes, otherwise, the texture arrays will serve stale data.
- `this.arrays` maps are tied to specific `WebGL2RenderingContext` instances; context loss requires manual invalidation or re-creation of the material state.
- `brush` and `biomeLayers` are explicitly ignored during serialization (`_serializationIgnoreKeys`) and are not saved or loaded via `fromJson`.

## Configuration
No configuration.
