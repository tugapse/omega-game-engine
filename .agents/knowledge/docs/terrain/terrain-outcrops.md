# TerrainOutcropsBehaviour (`src/terrain/terrain-outcrops.ts`)

This file manages the procedural generation, rendering, and lifecycle of rock outcrops (large rocky hills and crags) across the terrain based on defined parameters.

## Look here to
- How to adjust the density or size of the rock outcrops when generating terrain.
- Where to modify the parameters that control which terrain layers support rock growth (`layers`).
- How to change the rendering appearance (e.g., switching from terrain-integrated shaders to plain color).
- How to force a complete recalculation of all rock tiles (`rebuild`).
- What inputs are required to generate the rock geometry for a specific area (`outcropRocks`).

## Not here
- The definition of the terrain grid structure itself: found in `terrain/terrain-data.md`.
- The specific logic for biome coverage: handled by `terrain/terrain-biomes.md`.
- The implementation details of the instanced mesh rendering: see `behaviours/renderer/instanced-mesh-renderer-behaviour.md`.

## How it works
### Refreshing Outcrop Tiles
1. `refresh()` is called during `update()`.
2. It checks for necessary dependencies (`terrain`, `scene`) and retrieves the camera position (`eye`).
3. It resolves the current rendering appearance (`resolveLooks(terrain)`).
4. It determines the camera's local position relative to the terrain.
5. It calculates the effective rendering radius (`reach`) based on `EngineQuality.scale(this.radius, 'grassRadius')`.
6. It iterates over a grid of potential tile coordinates (`tx`, `tz`) within the reach.
7. For each potential tile, it checks if the terrain data has changed (`versions(terrain.grid, ...)`).
8. If the tile is new or its data has changed, it calls `make()` to generate the rocks and creates a new `OutcropTile`.
9. It manages the `tiles` map, adding new tiles or deleting old ones outside the current view.
10. If any tile data changed (`this.dirty = true`), it calls `upload()` to push data to the GPU.

### Rendering Appearance Setup
1. `resolveLooks(terrain)` is called to check if the rendering configuration (`terrainTextures`, `color`, `castShadows`) has changed.
2. If the configuration changed, it generates the necessary `MeshData` using `outcropMeshes(VARIANTS)`.
3. It creates or updates `InstancedMeshRendererBehaviour` instances for each rock variant.
4. It sets the shader: either `TerrainShader` (if `terrainTextures` is true) or `LitMaterial` (if `terrainTextures` is false).
5. It adds the resulting `SceneEntity` instances to the scene.

### Tile Data Generation
1. `make()` is called for a new tile, using `outcropRocks()` to calculate the rock positions and properties based on the tile's area and the entity's options.
2. If rocks are found, `outcropInstances()` converts the rock list into packed `Float32Array` instances for each variant.
3. The resulting `OutcropTile` is stored in the `tiles` map.

## Changing it
### Adjusting Rock Generation Parameters
1. Modify values in `DEFAULT_OUTCROPS` or the properties of `TerrainOutcropsBehaviour` instance variables (e.g., `density`, `cell`, `size`).
2. If changing parameters, call `rebuild()` to force the system to re-evaluate all tiles based on the new settings.

### Changing Rendering Style (Terrain vs. Solid Color)
1. Change the boolean `terrainTextures` property in `TerrainOutcropsBehaviour`.
2. If switching to solid color, ensure `color` is set correctly.
3. Call `rebuild()` to trigger `resolveLooks()`, which will instantiate the appropriate `LitMaterial` or `TerrainShader`.

## Contracts & pitfalls
- The `outcropRocks` function relies on `TerrainGrid` methods like `cellAt`, `get`, `heightAtLocal`, and `normalAt` returning valid data for the calculation to proceed.
- The `versions` method relies on the terrain chunks having defined `heightVersion`, `splatVersion`, `plantsVersion`, and `biomeVersion`.
- The `outcropInstances` function assumes that the `variants` count matches the number of arrays created in `outcropInstances` and that `INSTANCE_FLOATS` is correct for packing.
- The `refresh()` logic uses `perFrame` to limit how many tiles are processed per update cycle if `holdDuringStrokes` is true.

## Configuration
No configuration.
