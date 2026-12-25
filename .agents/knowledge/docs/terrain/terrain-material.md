# TerrainMaterial (`src/terrain/terrain-material.ts`)

This file defines `TerrainMaterial`, which manages the rendering properties, layer definitions, and WebGL texture array generation for terrain rendering, inheriting from `LitMaterial`.

## Look here to
- how to change the texture blending behavior using `heightBlend`
- where to modify the terrain layer definitions (`layers`)
- how to force a regeneration of the texture arrays for a specific WebGL context
- what parameters control the visual variation of large terrain patches (`macroVariation`)
- how to load external textures via URI into the material's texture arrays

## Not here
- The definition of the terrain layers themselves: found in [terrain/terrain-rules.md].
- The core resource loading mechanism: handled by [core/resources/resource-loader.md].
- The base material class implementation: defined in [materials/lit-material.md].

## How it works
### Instantiating and Initializing
1. An instance of `TerrainMaterial` is created via `TerrainMaterial.instanciate()`.
2. The constructor initializes properties and registers internal state keys (`arrays`, `packed`, etc.) to be ignored during serialization.

### Retrieving Shader Uniforms
1. `uniforms()` is called to get shader data.
2. It checks if `this.packed` exists and if its version matches `this.version`.
3. If stale, it calls `TerrainLayers.packUniforms(this.layers)` to generate new data and updates `this.packed`.

### Generating/Retrieving Textures
1. `textures(gl)` is called with a `WebGL2RenderingContext`.
2. It checks `this.arrays` for an existing texture set matching the context and `this.textureVersion`.
3. If stale or missing, it initializes new `TextureArray`s (`albedo`, `normal`) based on `this.layers.length` and `this.textureSize`.
4. It iterates through the layers, calling `TerrainMaterial.groundTexture(layer.ground, size)` to get cached textures.
5. For each layer, it sets the texture data on the array and conditionally calls `TerrainMaterial.loadInto` if `layer.albedoUri` or `layer.normalUri` is present.
6. Mipmaps are generated for both arrays, and the new set is stored in `this.arrays`.

### Serialization
1. `toJsonObject()` maps the current state, ensuring `tint`, `height`, and `slope` arrays in layers are correctly copied.
2. `fromJson(jsonObject)` updates properties from the loaded JSON, specifically calling `this.changed(true)` to mark the material as modified.

### Texture Generation Flow
1. `groundTexture(kind, size)` is called to generate or retrieve a cached `GroundTexture` using the `generated` map keyed by `${kind}:${size}`.
2. `loadInto(gl, array, layer, uri)` is called if a URI exists. This attempts to load the image via `Resources.for(gl).loadImage(uri)` and draws it onto a canvas, then sets the data into the `TextureArray`.

## Changing it
### Adjusting Layer Blending Behavior
1. Modify the `heightBlend` property to change how texture heights influence layer blending.
2. If the change requires a full texture rebuild, call `changed(true)` on the material instance.

### Changing Texture Resolution
1. Update the `textureSize` property to change the texel size for all layers.
2. This requires calling `changed(true)` to invalidate the texture cache, forcing a regeneration in `textures(gl)`.

### Implementing a New Terrain Layer Type
1. Define the new layer type in `terrain-rules.ts` (external dependency).
2. Update `MAX_TERRAIN_LAYERS` in `terrain-data.ts` if necessary.
3. Ensure the new layer type is handled correctly by `TerrainMaterial.groundTexture` by updating `GroundTextures.create` logic (external dependency).
4. Call `changed(true)` after updating the `layers` array.

## Contracts & pitfalls
- The `layers` array dictates the maximum number of texture layers generated; the actual count used is `Math.max(1, Math.min(this.layers.length, MAX_TERRAIN_LAYERS))`.
- `biomeLayers` is set by terrain systems and is not saved during serialization.
- Changes to `layers` or parameters require calling `changed(textures)` or `changed(true)` to update internal versions (`version` or `textureVersion`).
- `loadInto` relies on `document` existing; if running in a non-browser environment, texture loading will fail silently (warns to console).
- The `generated` map caches textures based on `kind` and `size`; ensure texture generation logic in `GroundTextures.create` is deterministic for the same inputs.

## Configuration
No configuration.
