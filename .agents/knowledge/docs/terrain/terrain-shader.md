# TerrainShader (`src/terrain/terrain-shader.ts`)

This file implements `TerrainShader`, a specialized shader responsible for rendering terrain chunks, supporting features like triplanar mapping, splat texturing, biome mapping, and cave rendering.

## Look here to
- How to change the terrain detail distance used by the shader program.
- Where to modify the logic for compiling a new shader variant when `triplanar` or `cave` status changes.
- How to inject cave shape data (`CaveShapeUniforms`) into the shader for rendering.
- How to update or change the texture bindings for splat maps or biome maps on a chunk.
- What the `caveLayers` function determines regarding which material layers are used for cave walls and floors.

## Not here
- The definition of `TerrainMaterial` or `TerrainChunkData` structures.
- The core rendering pipeline setup, which is managed by `engine.ts`.
- The specific logic for texture creation and binding, which relies on `WebGL2RenderingContext` methods.
- The list of all shader uniforms, which is detailed in `enums/shader-uniforms.enum.md`.

## How it works
### Initialization and Program Selection
1. The `TerrainShader` constructor sets the fragment and vertex URIs to `ShaderSources.frag.terrain` and `ShaderSources.vertex.default`.
2. `initialize()` checks if the shader is already initialized.
3. It determines the required shader variant defines based on `INSTANCED`, `TRIPLANAR` (derived from `EngineQuality.pick`), `CAVE`, and `CAVE_CUT`.
4. It uses a shared `programs` map keyed by `WebGL2RenderingContext` and the define string to retrieve or asynchronously compile the correct `WebGLProgram`.
5. If a new variant is required, `super.initialize()` is called, and the resulting program is stored in `this._shaderProgram`.

### Data Upload (`loadDataIntoShader`)
1. Before calling `Shader.prototype.loadDataIntoShader.call(this)`, it checks if `this.triplanar` has changed since initialization and calls `recompile()` if necessary.
2. It uploads material uniforms (layer counts, tiling, height, slope, tint, blending factors, base Y, brush data) to the active program.
3. If `this.cave` is false, it uploads cave shape uniforms (`u_caveCount`, `u_caveFrame`, `u_caveA[0]`, etc.) if `this.caveShapes` is present.
4. If `this.cave` is true, it calls `caveLayers(m)` to determine wall/floor indices and uploads `u_caveLayers`, `u_caveDark`, and `u_caveDarkness`.
5. It sets the camera position using `Camera.mainCamera.transform.worldPosition`.
6. It binds and uploads material textures (albedo, normal) to specific `TERRAIN_UNITS`.
7. It calls `updateSplat()` and `updateBiome()` to ensure the correct textures are bound and uploaded.

### Biome Map Update (`updateBiome`)
1. If `this.biomeTexture` does not exist, it is created and configured for texture sampling.
2. It checks if the chunk's biome version matches `this.biomeVersion`. If so, it exits.
3. It calculates the required texture size from `map.length`.
4. It uploads the chunk's `biomeMap` data (or a fallback red texture if null) to `this.biomeTexture`.

### Splat Map Update (`updateSplat`)
1. If `this.splatTextures` are null, two textures are created and configured based on `this.chunk?.settings.splatResolution`.
2. It checks if the chunk's splat version matches `this.splatVersion`. If so, it exits.
3. It uploads the chunk's `splat[0]` and `splat[1]` data to the respective textures.

## Changing it
### Modifying the shader variant selection logic
1. Modify the logic within `initialize()` to change which defines are added to `this.defines` based on runtime conditions.
2. Ensure that if the condition changes, `this.recompile()` is called to trigger a program swap.

### Changing how cave data is passed to the shader
1. Modify the `CaveShapeUniforms` interface or the logic that sets `this._caveShapes` to provide different data structures.
2. Update the uniform setting logic inside `loadDataIntoShader()` to handle the new structure.

### Altering the default texture unit assignments
1. Change the constants in `TERRAIN_UNITS` object.
2. Update all corresponding calls in `loadDataIntoShader()` where textures are bound using these units.

## Contracts & pitfalls
- The `programs` map relies on the `WebGL2RenderingContext` instance being consistent across calls; sharing programs across chunks requires careful management of the `usesSharedProgram` flag during compilation.
- `recompile()` is asynchronous and triggers a state change (`this._initialized = false`), meaning subsequent calls to `use()` might draw with the old program until the new one resolves.
- `updateBiome()` and `updateSplat()` rely on `this.chunk` being available and having valid `biomeVersion` or `splatVersion` properties on the chunk data.
- The `caveLayers` function assumes that if a layer kind ('rock', 'dirt', 'gravel') is not found, the fallback logic (e.g., `Math.max(find('rock'), 0)`) will yield a safe index.

## Configuration
No configuration.
