# TerrainOutcropsBehaviour (`src/terrain/terrain-outcrops.ts`)

This file manages the dynamic generation, rendering, and updating of rocky outcrops on the terrain, creating rock instances based on terrain features near the camera.

## Look here to
- How to change the distance (`radius`) at which rock outcrops are generated around the camera.
- Where to configure the density and size parameters for rock placement (`density`, `size`).
- How to enable or disable the use of custom rock assets via the `entries` array.
- How to force a complete regeneration of all rock instances (`rebuild`).
- Where to adjust the visual appearance of the rocks (e.g., `color`, `terrainTextures`).

## Not here
- The definition of a single rock instance's geometry data: this is handled by `OutcropRocks` logic, which is referenced but not defined here.
- The specific logic for terrain height calculation: this is retrieved from the parent `TerrainBehaviour` via the `terrain` getter.
- The rendering pipeline setup for the terrain itself: this is managed by `TerrainBehaviour` and its associated shaders.
- The definition of the rock asset library structure: this is managed by `PropLibrary` and `TerrainPropEntry`.

## How it works
### Initialization and Setup
1. The `TerrainOutcropsBehaviour` is instantiated, initializing its `PropLibrary` and setting up internal state tracking (`tiles`, `renderers`, etc.).
2. The `update` method calls `refresh()` every frame to manage visibility and generation.
3. `refresh()` first resolves rendering properties via `resolveLooks(terrain)` if textures, color, or shadows have changed.
4. It calculates the camera's position (`eye`) and determines the relevant area based on the terrain height and the configured `radius`.
5. It iterates through potential tile coordinates within the reach, checks the terrain state using `versions()`, and if the tile is new or outdated, it calls `make()` to generate the rock data.
6. `make()` determines rock placement using `OutcropRocks.place()` based on configuration and terrain data, generating an `OutcropTile`.
7. For each generated tile, `field?.set()` is called to update the plant field data, and if changes occur, `this.dirty` is set to true.
8. After iterating through potential tiles, it cleans up tiles that are outside the current view range.
9. Finally, if `this.dirty` is true, `upload()` is called to aggregate all tile data into buffers and update the `InstancedMeshRendererBehaviour` instances.

### Rendering Update Flow
1. `resolveLooks(terrain)` checks if rendering properties (`terrainTextures`, `color`, `castShadows`) have changed compared to the stored `looks`.
2. If changes are detected, it drops existing renderers (`dropRenderers()`) and creates new `SceneEntity` instances, each equipped with an `InstancedMeshRendererBehaviour`.
3. The shader used depends on `terrainTextures`: either a custom `LitMaterial` is used, or the parent terrain's `TerrainShader` is used.
4. The resulting renderers are stored in `this.renderers`, and `this.dirty` is set to true, triggering an upload on the next update.

## Changing it
### Adjusting Rock Generation Radius
1. Modify the `radius` property in `TerrainOutcropsBehaviour`.
2. Ensure the corresponding `EngineQuality.scale` call inside `refresh()` correctly uses the new value.

### Changing Rock Visual Appearance
1. Modify the `color` array or the `terrainTextures` boolean property.
2. This change will automatically trigger a call to `resolveLooks()`, which rebuilds the necessary renderers.

### Integrating Custom Rock Assets
1. Define a new `TerrainPropEntry` in the `entries` array.
2. Ensure the asset path in the entry points to a valid asset registered in the `PropLibrary`.
3. The `make()` method handles the logic for incorporating these custom assets alongside built-in rocks.

## Contracts & pitfalls
- The `versions()` method relies on the parent `TerrainGrid` providing consistent `heightVersion`, `splatVersion`, `plantsVersion`, and `biomeVersion` for accurate tile caching.
- Changes to `this.seed` or `this.libraryKey` will force a full regeneration and reset of the rock placement logic.
- The `upload()` method assumes that all `t.parts[k]` arrays are correctly sized according to `INSTANCE_FLOATS` for the corresponding renderer.
- The `refresh()` logic uses `holdDuringStrokes` to prevent immediate tile updates while terrain modification is active.

## Configuration
No configuration.
