# TerrainShader (`src/terrain/terrain-shader.ts`)

This file manages the WebGL shader program used for rendering terrain chunks, handling compilation variants based on material properties like triplanar shading or cave presence.

## Look here to
- How to change the terrain detail distance used during rendering?
- How to force a shader recompile when material properties change?
- Where to modify the texture unit assignments for albedo, normal, and splats?
- How to pass cave shape data to the shader when rendering terrain with holes?
- How to update the biome map texture for a specific terrain chunk?

## Not here
- The definition of the terrain chunk data structure: See [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The definition of the terrain material properties: See [terrain/terrain-material.md](/src/terrain/terrain-material.md).
- The core rendering pipeline settings: See [engine.md](/engine.md).

## How it works
### Initializing the Shader Program
1. The `TerrainShader` is instantiated with a `WebGL2RenderingContext`, `TerrainMaterial`, and optional `TerrainChunkData`.
2. `initialize()` is called, which checks if the shader is already initialized.
3. It determines the required shader variant defines based on `this.triplanar`, `this.layerCount`, and whether `this.cave` is true or if `this._caveShapes` exist.
4. A unique key is generated from these defines, and the shared program map (`programs`) is checked for an existing promise for this key.
5. If no program exists, `super.initialize()` is called, and the resulting program is stored in the shared map, ensuring all chunks sharing the variant use the same compiled program.

### Loading Data for Rendering
1. `loadDataIntoShader()` is called before rendering.
2. It first checks if `this.triplanar` or `this.layerCount` have changed since initialization; if so, `recompile()` is called.
3. Standard `Shader.prototype.loadDataIntoShader` is called.
4. Material uniforms (tiling, height, slope, tint, etc.) are uploaded using `this.setVec4Array`, `this.setFloat`, etc.
5. If not in cave mode, cave shape uniforms are uploaded if `this.caveShapes` is present, using the `terrainMatrix`.
6. If in cave mode, `TerrainShader.caveLayers(m)` is called to determine wall/floor layers, and `u_caveDark` is set.
7. Camera position is set using `Camera.mainCamera.transform.worldPosition`.
8. Material textures (albedo, normal) are bound to fixed texture units (`TERRAIN_UNITS`).
9. `updateSplat()` and `updateBiome()` are called to ensure the chunk-specific textures are current before binding them to their respective texture units.

### Updating Chunk Textures
1. `updateBiome()` checks if the chunk's `biomeVersion` matches `this.biomeVersion`. If not, it creates or updates the `this.biomeTexture` using the chunk's `biomeMap`.
2. `updateSplat()` checks if the chunk's `splatVersion` matches `this.splatVersion`. If not, it creates or updates both `this.splatTextures[0]` and `this.splatTextures[1]` using the chunk's `splat` data.

## Changing it
### Modifying Shader Variant Logic
1. To change which defines trigger a recompile, modify the logic within `initialize()` where `this.defines` is constructed.
2. If you need a new variant (e.g., `INSTANCED_WITH_CAVE`), add the new define to the array construction in `initialize()`.
3. Ensure that any new state that affects this variant is tracked by setting/getting properties that influence `this.triplanar` or `this.cave`.

### Adjusting Cave Rendering Parameters
1. To change the default cave depth or darkness, modify the public properties `caveDarkDepth` or `caveDarkness`.
2. If these values are used in `loadDataIntoShader()`, no other files need modification, as they are read directly.

### Changing Texture Unit Assignments
1. To reassign texture units, modify the `TERRAIN_UNITS` constant at the top of the file.
2. If you change a unit number, you must update all corresponding calls in `loadDataIntoShader()` where `this.setInt` is used for texture binding.

## Contracts & pitfalls
- The `programs` map relies on `WebGL2RenderingContext` identity for caching; ensure context switching is handled correctly if multiple contexts are used.
- Changing `this.caveShapes` triggers a recompile only if the presence (`had !== has`) changes, not if the content changes, unless the recompile is manually forced via `recompile()`.
- `loadDataIntoShader()` calls `recompile()` if `this.triplanar` or `this.layerCount` change, but this frame will render with the *old* program while the new one compiles.
- `updateBiome()` and `updateSplat()` rely on `this.chunk` being present to read versions and data; if `this.chunk` is null, fallback values are used.

## Configuration
No configuration.
