# TerrainMaterial (`src/terrain/terrain-material.ts`)

This file defines the `TerrainMaterial` class, which manages the rendering properties, layer definitions, and texture array generation necessary for rendering terrain geometry using WebGL.

## Look here to
- How to change the blending behavior between terrain layers (e.g., adjusting `heightBlend`).
- Where to modify the default set of terrain layers used by the material.
- How to ensure texture arrays are regenerated when terrain parameters change.
- How to load custom textures via URI into specific terrain layers.

## Not here
- The definition of the terrain layer rules and blending logic: found in `./terrain-rules`.
- The definition of the texture array structure: found in [textures/texture-array.ts](/textures/texture-array.md).
- The serialization structure for material properties: found in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md).

## How it works
### Instantiating TerrainMaterial
1. `TerrainMaterial.instanciate()` is called to create a new instance, inheriting from `LitMaterial`.
2. The constructor initializes the material, adding internal state keys (`arrays`, `packed`, `textureVersion`, `version`, `brush`, `biomeLayers`) to `_serializationIgnoreKeys`.

### Retrieving Shader Uniforms
1. `uniforms()` is called.
2. It checks if `this.packed` exists and if its `version` matches `this.version`.
3. If stale or non-existent, `packLayerUniforms(this.layers)` is called to generate the data, and `this.packed` is updated.
4. The packed data is returned.

### Generating/Retrieving Texture Arrays
1. `textures(gl)` is called with a `WebGL2RenderingContext`.
2. It checks `this.arrays` for an existing texture set matching `this.textureVersion`. If found, it returns the cached set.
3. If stale or missing, existing textures are destroyed.
4. The required count is determined by `Math.max(1, Math.min(this.layers.length, MAX_TERRAIN_LAYERS))`.
5. New `TextureArray` instances are created for albedo and normal.
6. The material iterates over the first `count` layers, calling `cachedGroundTexture` to get the base texture, and setting the layer data on the texture arrays.
7. If `layer.albedoUri` or `layer.normalUri` exists, `loadInto` is called asynchronously to load external images.
8. Mipmaps are generated for both arrays.
9. The new texture set is stored in `this.arrays` and returned.

### Deserializing Material State
1. `fromJson(jsonObject)` is called.
2. It first calls `super.fromJson(jsonObject)`.
3. It selectively updates `layers`, `heightBlend`, `macroVariation`, `triplanar`, and `textureSize` from the JSON object.
4. Finally, `this.changed(true)` is called to increment the material version.

## Changing it
### Adjusting Blending Behavior
1. Modify the `heightBlend` property on `TerrainMaterial` to change the influence of texture heights on layer blending.
2. If the change requires a texture update, call `material.changed(true)` to increment `this.version`.

### Changing Layer Definitions
1. Modify the `layers` property, which defaults to `defaultLayers()` from `./terrain-rules`.
2. If the layer definitions change, call `material.changed(true)` to increment `this.version`.

### Changing Texture Resolution
1. Update the `textureSize` property on `TerrainMaterial`.
2. If this change necessitates regenerating textures, call `material.changed(true)` to increment `this.version`.

## Contracts & pitfalls
- The `layers` array must contain objects conforming to `TerrainLayer` structure for `uniforms()` and `textures()` to function correctly.
- Changes to `layers` or `textureSize` require calling `changed(true)` to ensure `uniforms()` and `textures()` regenerate state based on the new configuration.
- `cachedGroundTexture` relies on the `kind` and `size` being consistent across calls to prevent texture duplication or incorrect rendering.
- `loadInto` requires a browser environment (`typeof document === 'undefined'` check) to execute image loading logic.

## Configuration
No configuration.
