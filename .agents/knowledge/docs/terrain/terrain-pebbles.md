# TerrainPebblesBehaviour (`src/terrain/terrain-pebbles.ts`)

This file manages the generation, rendering, and updating of small, instanced rock meshes (pebbles) scattered across the terrain surface near the camera.

## Look here to
- How to adjust the density or size of the pebbles generated for a tile.
- Where to modify the criteria for which terrain layers the pebbles are allowed to sit on (`layers`).
- How to change the visual appearance (color, material properties) of the pebbles.
- How to control the spatial extent of the pebble generation around the camera (`radius`).
- How to force a complete recalculation of all generated pebble tiles (`rebuild`).
- What parameters influence the pebble distribution, such as `maxSlope` or `clusters`.

## Not here
- The core logic for terrain geometry or biome data is in the terrain system ([terrain/terrain-data.md](/src/terrain/terrain-data.md)).
- The specific rendering implementation for instanced meshes is handled by [InstancedMeshRendererBehaviour](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.md).
- The definition of the terrain's plant channels is found in [terrain-data.md](/src/terrain/terrain-data.md).

## How it works
### Refreshing Pebble Tiles
1. `refresh()` is called during `update()`.
2. It determines the camera position (`eye`) via `Camera.mainCamera`.
3. It calculates the local coordinates relative to the terrain and determines the height above ground (`above`).
4. It scales `radius` and `density` using `EngineQuality.scale` based on engine quality settings.
5. It calculates a bounding box of tiles (`t0x` to `t1x`, `t0z` to `t1z`) based on the reach distance.
6. It iterates through candidate tiles, sorting them by distance (`d`) from the camera.
7. For each tile, it checks if it needs to be created or updated by comparing a generated `key` against the stored tile's key.
8. If a tile is new or its key has changed, `make()` is called to generate the pebble data.
9. The tile's draw count is adjusted based on a grass falloff factor (`f`) derived from distance and height.
10. Finally, it cleans up any tiles that are outside the current reach (`want` set).

### Initializing Pebble Appearance
1. `resolveLooks()` is called when the pebble color changes or if the material hasn't been initialized.
2. It checks if the color key matches the stored `looks`.
3. If not, it generates the necessary rock mesh data using `rockVariants` and creates a new `LitMaterial` based on the current `color`.

## Changing it
### Adjusting Pebble Density and Size
1. Modify `density` or `size` properties on the `TerrainPebblesBehaviour` instance.
2. Ensure `rebuild()` is called if the change needs to take effect immediately, or rely on the next `update()` cycle.

### Changing Pebble Layer Selection
1. Modify the `layers` array property on the `TerrainPebblesBehaviour` instance.
2. If changing layers, ensure `rebuild()` is called to re-evaluate which tiles are valid.

### Modifying Pebble Visuals
1. Change the `color` array property on the `TerrainPebblesBehaviour` instance.
2. This automatically triggers `resolveLooks()`, updating the `LitMaterial` and mesh data if necessary.

## Contracts & pitfalls
- The pebble generation relies heavily on the terrain grid data (`terrain.grid`) being stable for the duration of the tile calculation.
- The `key` used to track tiles (`chunk.heightVersion:chunk.splatVersion:chunk.plantsVersion:chunk.biomeVersion:numbers`) must accurately reflect all input parameters (`numbers`) and terrain state for correct caching.
- The `pebbleTile` function performs complex probabilistic filtering; changing its internal logic requires careful testing against the `PebbleOptions` contract.
- The `InstancedMeshRendererBehaviour` must correctly handle the `INSTANCE_FLOATS` structure passed to `setInstances`.

## Configuration
No configuration.
