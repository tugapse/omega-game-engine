# TerrainGrassBehaviour (`src/terrain/terrain-grass.ts`)

This file manages the dynamic generation, rendering, and lifecycle of grass tufts across terrain tiles, adapting rendering based on camera proximity and terrain state.

## Look here to
- How do I change the grass density or rendering radius based on quality settings?
- Where do I modify the grass presets (`GRASS_PRESETS`) or the default grass options (`DEFAULT_GRASS`)?
- How can I force a complete regeneration of all grass tiles when core parameters like mesh or wind change?
- What is the flow for generating grass tiles when using custom `TerrainPropEntry` assets instead of built-in tufts?
- How do I ensure grass tiles are correctly dropped and cleaned up when the behaviour is destroyed?

## Not here
- The definition of a single grass tuft mesh is in `grassTuft` (local function).
- The logic for sampling grass layer coverage at a point is handled by `biomeCover` (local function).
- The structure of the terrain grid itself is defined in `TerrainGrid` (local import).
- The specific rendering implementation details of instanced meshes are in `InstancedMeshRendererBehaviour` ([behaviours/renderer/instanced-mesh-renderer-behaviour.md]).

## How it works
### Initializing Grass Rendering
1. `TerrainGrassBehaviour` is instantiated, creating a `LitMaterial` and a default `MeshData` via `grassTuft()`.
2. The `constructor` initializes the `PropLibrary` and sets up internal state tracking (`tiles`, `version`).
3. `update(elapsed)` calls `refresh()` to manage tile visibility and rendering.

### Refreshing Grass Tiles (Dynamic Culling/Generation)
1. `refresh()` determines the camera position (`eye`) and the terrain height at that point.
2. It calculates the horizontal `reach` based on the current `radius` and vertical distance (`above`).
3. It iterates over a calculated set of required tiles (`order`), sorting them by distance (`d`).
4. For each required tile, it checks if the tile exists in `this.tiles` and if its `key` matches the current terrain/grass state.
5. If the tile is new or stale, it calls `this.make()` to generate it, provided `holdDuringStrokes` is false and `perFrame` allows it.
6. The grass falloff factor (`f`) is calculated using `grassFalloff(Math.hypot(d, above), radius)`.
7. For existing tiles, the renderer's draw count is updated using `p.renderer.drawCount = Math.round(p.count * f)`, and LOD is set via `setPropLod`.
8. Tiles not in the `want` set are dropped using `this.drop(t)`.

### Generating Grass Tiles (Default/Built-in)
1. `make()` checks if any `TerrainPropEntry` are enabled.
2. If entries are enabled, it calls `makeFromEntries()`.
3. If no entries are enabled, it calls `grassTile()` to generate the base tuft data, potentially using `splitGrass()` if multiple `GrassKind`s are defined.
4. The resulting groups are processed by `kindPart()` to create `SceneEntity` instances with `InstancedMeshRendererBehaviour`.

### Generating Grass Tiles (Prop/Entry Based)
1. `makeFromEntries()` filters for enabled `TerrainPropEntry`.
2. It determines the appropriate asset sets (either `null` for built-in props or fetching from `this.library`).
3. It calls `entryTile()` to get groups of grass data based on terrain features and scaled prop definitions.
4. If the entry is a built-in prop (`BUILTIN_PROP`), it uses `kindPart()` with the corresponding `DrawnKind`.
5. If it's a library prop, it iterates through LOD variants, creates a `PropDraw`, and adds the resulting entity to the scene.

## Changing it
### Adjusting Grass Density and Radius
1. Modify `DEFAULT_GRASS.density` or `DEFAULT_GRASS.height`/`DEFAULT_GRASS.width` in `src/terrain/terrain-grass.ts`.
2. If changing `radius` or `density` dynamically, ensure `applyTerrainQuality(q: TerrainQuality)` is called, or call `rebuild()` if the change is structural.

### Switching from Built-in Kinds to Library Props
1. Modify the `entries` array in the `TerrainGrassBehaviour` instance to include relevant `TerrainPropEntry` objects.
2. Ensure the necessary assets are loaded into `this.library` via `PropLibrary`.
3. The system will automatically switch to calling `makeFromEntries()` instead of `grassTile()` when `this.entries` contains enabled props.

### Modifying Grass Appearance (Presets)
1. Change values within the `GRASS_PRESETS` array in `src/terrain/terrain-grass.ts`.
2. If using presets, ensure `this.kinds` in the behaviour instance is populated with these presets.
3. Call `resolveKinds()` to update the `DrawnKind` structures before the next `refresh()`.

## Contracts & pitfalls
- The tile key (`key`) relies on `chunk.heightVersion`, `chunk.splatVersion`, `chunk.plantsVersion`, and `chunk.biomeVersion` matching the grass parameters (`this.seed`, `this.layers`, etc.); mismatching these forces a rebuild.
- `grassTile` relies on the `cover` function providing valid coverage weights for all layers specified in `o.layers`.
- `splitGrass` assumes that the input `data` count corresponds correctly to the number of tufts generated by `grassTile`.
- When using library props, the `scaledEntry` function must correctly map prop units to the behaviour's `height` and `width`.
- The `refresh()` logic relies on `Camera.mainCamera` being available or `this.center` being set for correct positioning.

## Configuration
No configuration.
