# TerrainOutcropsBehaviour (`src/terrain/terrain-outcrops.ts`)

This file manages the dynamic generation, rendering, and updating of rocky outcrops on the terrain, creating rock instances based on terrain features near the camera.

## Look here to
- How do I change the distance (`radius`) at which rock outcrops are generated?
- Where should I modify the configuration for rock density or tile size?
- How can I force a complete regeneration of all rock instances?
- What controls the visual style (e.g., textures vs. plain color) of the outcrops?
- How do I integrate custom rock assets via the `entries` property?

## Not here
- The definition of a single rock instance's data structure: `OutcropTile` interface.
- The specific logic for calculating terrain height at a point: `TerrainGrid` (referenced via `TerrainBehaviour`).
- The implementation details of the rock placement algorithm: `OutcropRocks` (referenced via `OutcropRocks.place`).
- The rendering pipeline setup for the base terrain: `TerrainShader` (referenced via `TerrainShader`).

## How it works
### Initialization and State Management
1. The `TerrainOutcropsBehaviour` is instantiated, initializing `PropLibrary` and setting default configuration values (e.g., `density`, `radius`).
2. The `update` method calls `refresh()` to manage the scene state.
3. `refresh()` checks if the configuration keys (`libraryKey` vs `propsKey`) have changed; if so, it increments `looksMade`, clears `propLooks`, and sets `dirty = true`.
4. It calculates the camera's world position (`eye`) and determines the relevant terrain area based on `radius` and terrain height (`ground`).
5. It iterates over potential tile coordinates within the reach, generating a unique key based on terrain versions and configuration.
6. For each tile, `make()` is called to generate the `OutcropTile` data, which involves calling `OutcropRocks.place` to determine rock locations.
7. If the tile is new or its key differs, it is added to `this.tiles`, and `field.set()` is called to register the prop cells.
8. Tiles outside the calculated reach are deleted from `this.tiles`.
9. Finally, `field.settle()` is called, and if `this.dirty` is true, `upload()` is called to push data to the GPU.

### Rendering Update Flow
1. `resolveLooks()` is called to check if rendering properties (`terrainTextures`, `color`, `castShadows`) have changed.
2. If changes are detected, `dropRenderers()` removes old entities.
3. New `SceneEntity` instances are created for each rock mesh variant, each equipped with an `InstancedMeshRendererBehaviour`.
4. A `LitMaterial` or `TerrainShader` is selected based on `this.terrainTextures` to configure the shaders used by the renderers.
5. The renderers are added to the scene, and `this.dirty` is set to true.
6. `upload()` aggregates the instance data (`t.parts[k]`) from all active tiles into single buffers and calls `renderer.setInstances()` on all managed renderers.

## Changing it
### Adjusting Generation Radius and Density
1. Modify the `radius` or `density` properties on the `TerrainOutcropsBehaviour` instance.
2. Ensure `refresh()` is called during the next `update()` cycle to trigger recalculation.

### Changing Rock Visuals (Texture vs. Color)
1. Change the `terrainTextures` boolean property.
2. If set to `false`, modify the `color` property to set the plain color.
3. Call `rebuild()` or ensure the next `update()` triggers `resolveLooks()` to regenerate renderers using `LitMaterial`.

### Integrating Custom Rock Assets
1. Populate the `entries` array with `TerrainPropEntry` objects, ensuring `e.enabled` is true for the desired assets.
2. If using custom assets, ensure they are available in the `PropLibrary` instance.
3. Call `rebuild()` to force the system to re-evaluate prop placements using the new entries.

## Contracts & pitfalls
- The `refresh()` method relies on `Camera.mainCamera` being available to determine the camera position (`eye`).
- The `versions()` method assumes that `TerrainGrid` provides consistent chunking information (`cellAt`, `get`) for accurate state tracking.
- If `holdDuringStrokes` is true, tile generation is paused until the terrain stroke ends, which affects real-time responsiveness.
- `upload()` assumes that all relevant tile parts (`t.parts[k]`) are correctly sized and structured according to `INSTANCE_FLOATS`.
- Changes to `VARIANTS` (the number of rock meshes) require updating the initialization of `this.meshes` in `resolveLooks()`.

## Configuration
No configuration.
