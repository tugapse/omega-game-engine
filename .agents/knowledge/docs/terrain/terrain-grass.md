# TerrainGrassBehaviour (`src/terrain/terrain-grass.ts`)

This file manages the rendering and lifecycle of grass tufts across terrain tiles, handling procedural generation, quality scaling, and dynamic rendering based on camera proximity.

## Look here to
- How to change the visual characteristics of grass tufts (e.g., blade count, lean, droop)
- Where to adjust the grass rendering distance or density settings
- How to implement different grass types by defining new `GrassKind` presets
- How the grass tiles are generated and updated based on terrain chunk data
- Where to modify the mixing behavior between different grass kinds (e.g., patchiness)

## Not here
- The definition of a single grass tuft's geometry: defined in `grassTuft` function.
- The specific logic for terrain height or biome data: found in `TerrainBehaviour` ([terrain/terrain-behaviour.md](/src/terrain/terrain-behaviour.md)).
- The rendering pipeline for individual instances: managed by `InstancedMeshRendererBehaviour` ([behaviours/renderer/instanced-mesh-renderer-behaviour.md](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.md)).

## How it works
### Initializing Grass Behaviour
1. The `TerrainGrassBehaviour` is instantiated, setting up default material and generating a base `MeshData` using `grassTuft()`.
2. The `constructor` initializes the `LitMaterial` with default colors and roughness settings.

### Updating Grass Tiles (`refresh`)
1. The `refresh` method determines the camera's world position (`eye`) using `this.center` or `Camera.mainCamera`.
2. It calculates the horizontal reach (`reach`) based on the current `radius` and the vertical distance to the ground (`above`).
3. It iterates over a calculated set of required tile coordinates (`order`), prioritizing tiles closest to the camera.
4. For each required tile, it checks if a tile exists in `this.tiles` and if its key matches the current state (including terrain version and grass configuration).
5. If the tile is missing or outdated, `this.make()` is called to generate it, and the tile is added to `this.tiles`.
6. The grass falloff factor (`f`) is calculated using `grassFalloff` based on the tile's distance, and the renderer's draw count is updated accordingly.
7. Tiles outside the calculated reach are dropped using `this.drop()`.

### Making a Tile (`make`)
1. `grassTile` is called, passing the terrain grid and a `GrassCover` function derived from `biomeCover` to sample ground coverage.
2. If only one grass kind is active, the resulting data is used directly; otherwise, `splitGrass` is called to distribute the tufts among the defined `kinds` based on weights and patchiness.
3. For each resulting group, a `SceneEntity` is created, parented to this behaviour, and an `InstancedMeshRendererBehaviour` is attached.
4. The renderer is configured with the appropriate `MeshData`, `LitMaterial`, and wind parameters.

### Rendering Kinds (`resolveKinds`)
1. This method checks if the configuration (`kinds`, `patches`, `tipShade`, etc.) has changed by comparing a generated key (`kindsKey`).
2. If changed, it iterates over `this.kinds`, creating a new `LitMaterial` for each, and generates a corresponding `DrawnKind` structure, which is stored in `this.drawnKinds`.

## Changing it
### Adjusting Grass Visuals (Tuft Shape)
1. Modify the `GrassTuftOptions` interface or the `DEFAULT_TUFT` constant in `src/terrain/terrain-grass.ts`.
2. If the change affects the base mesh, call `this.mesh = grassTuft();` in the `constructor` or call `this.rebuild()` to force regeneration of all tiles.

### Changing Grass Mixing Behavior
1. Modify the `kinds` array within `TerrainGrassBehaviour` to include or exclude `GrassKind` presets.
2. Adjust `this.patches` (0.0 to 1.0) to control the patchiness in `TerrainGrassBehaviour`.
3. Call `this.rebuild()` to ensure all existing tiles are dropped and regenerated with the new kind distribution.

### Changing Grass Rendering Distance
1. Modify `this.radius` in `TerrainGrassBehaviour` to change the maximum distance grass is rendered.
2. Call `this.rebuild()` to ensure the tile generation bounds are recalculated based on the new radius.

## Contracts & pitfalls
- The `grassTile` function relies on the `GrassCover` callback to correctly sample terrain coverage data from the `TerrainBehaviour` ([terrain/terrain-behaviour.md](/src/terrain/terrain-behaviour.md)).
- The tile key generation in `refresh` depends on `chunk.heightVersion`, `chunk.splatVersion`, etc.; if these versions change without the grass configuration changing, the tile will be rebuilt unnecessarily unless `holdDuringStrokes` is true.
- The `splitGrass` function uses specific trigonometric functions and noise sampling (`x / 14`, `z / 14`) which define the patch geometry and should not be altered without understanding the resulting visual noise patterns.
- The `grassTuft` function normalizes normals by dividing by the hypotenuse length; this normalization is crucial for correct lighting and should not be bypassed.

## Configuration
No configuration.
