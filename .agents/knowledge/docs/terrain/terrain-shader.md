# TerrainShader (`src/terrain/terrain-shader.ts`)

This file defines `TerrainShader`, which manages the WebGL program for rendering terrain chunks, handling variants based on material properties like triplanar shading or cave geometry.

## Look here to
- How to change the terrain detail distance used in rendering?
- How to enable or disable cave rendering for a specific chunk?
- What defines the shader variant when caves are present (e.g., `CAVE_CUT`)?
- How to update the splat or biome textures for a chunk?
- Where is the logic to determine the correct rock/dirt layers for cave walls/floors?

## Not here
- The definition of texture unit assignments: see `TERRAIN_UNITS`.
- The core rendering pipeline settings: see `engine.md`.
- The structure of the terrain chunk data: see `terrain-data.md`.
- The definition of the `TerrainMaterial` properties: see `terrain-material.md`.

## How it works
### Initializing TerrainShader Program
1. The `TerrainShader` constructor sets the `fragUri` to `ShaderSources.frag.terrain` and `vertexUri` to `ShaderSources.vertex.default`.
2. `initialize()` is called, which first checks if the shader is already initialized.
3. It determines the required shader defines (`INSTANCED`, `TRIPLANAR`, `CAVE`, `CAVE_CUT`) based on `this.defines`, `this.triplanar`, and `this.cave`.
4. It uses a shared program map (`programs`) keyed by `WebGL2RenderingContext` and the define string to find or compile the program variant.
5. If the variant is new, `super.initialize()` is called to compile, and the resulting program is stored.

### Loading Data for Rendering
1. `loadDataIntoShader()` is called before rendering.
2. It checks if `this.triplanar` has changed from `this.compiledTriplanar`; if so, `recompile()` is called.
3. It uploads material uniforms (layer count, tiling, height, etc.) from `this.material`.
4. If `this.cave` is false, it uploads cave shape uniforms (`u_caveFrame`, `u_caveA[0]`, etc.) if `this.caveShapes` is present.
5. If `this.cave` is true, it calls `caveLayers(m)` to get wall/floor indices and uploads cave depth/darkness uniforms.
6. It sets the camera position using `Camera.mainCamera.transform.worldPosition`.
7. It calls `updateSplat()` and `updateBiome()` to ensure textures are current.
8. It binds and uploads the material's texture arrays (albedo, normal) and the chunk's splat/biome textures.

### Updating Biome Texture
1. `updateBiome()` checks if the chunk's biome version (`this.chunk!.biomeVersion`) matches `this.biomeVersion`. If they match, it exits.
2. If not, it creates the texture if it doesn't exist.
3. It calculates the texture size from `map.length` and uploads the data using `gl.texImage2D`.

### Updating Splat Textures
1. `updateSplat()` checks if the chunk's splat version (`this.chunk?.splatVersion`) matches `this.splatVersion`. If they match, it exits.
2. If not, it creates the two splat textures if they don't exist, using `this.chunk?.settings.splatResolution`.
3. It uploads the data for both splat textures using `gl.texSubImage2D`.

## Changing it
### Changing Terrain Detail Distance
1. Modify the value passed to `TerrainShader.detailDistance` or change the logic within `EngineQuality.terrainDetailDistance` in `core/render/engine-quality.ts`.
2. No other files need modification as `loadDataIntoShader` reads this value directly.

### Enabling/Disabling Cave Rendering for a Chunk
1. In the chunk setup logic (external to this file), set the `cave` parameter in the `TerrainShader` constructor to `true` or `false`.
2. If setting to `true`, ensure `this._caveShapes` is populated by setting `caveShapes` property, which triggers `recompile()` if the state changes.

### Modifying Cave Geometry Calculation
1. Change the logic inside `caveLayers(m)` in `src/terrain/terrain-shader.ts`.
2. If the logic relies on specific layer names ('rock', 'dirt', 'gravel'), ensure those names are consistent with definitions in `TerrainMaterial`.

## Contracts & pitfalls
- The shader program is shared across chunks that share the same set of defines; modifying the program requires careful handling of the shared map (`programs`).
- Changing `this.triplanar` requires calling `recompile()` to update the program variant, but the current frame renders with the old program.
- If `this.caveShapes` changes its presence (`had !== has`), `recompile()` is triggered, which is an asynchronous operation.
- `updateBiome` assumes `map` is an array of length divisible by 4 for texture sizing.
- `caveLayers` defaults to using the 'rock' layer as the wall if no specific 'rock' layer is found, and defaults to the 'rock' layer as the floor if no 'dirt' or 'gravel' layer is found.

## Configuration
No configuration.
