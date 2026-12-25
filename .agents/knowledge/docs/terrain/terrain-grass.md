# TerrainGrassBehaviour (`src/terrain/terrain-grass.ts`)

This file manages the dynamic rendering, placement, and lifecycle of grass tufts across terrain tiles based on camera proximity and terrain state.

## Look here to
- determine if this component handles grass rendering for the current terrain view
- understand how grass tiles are created, updated, and removed based on camera distance (`radius`)
- find out how grass rendering switches between built-in kinds and custom library props
- see how terrain quality settings affect grass rendering parameters like density and radius
- check the logic for rebuilding the entire grass system when core parameters change
- locate the configuration options that control grass density, radius, and tile size

## Not here
- The definition of a single grass tuft's geometry or material properties ([core/mesh.ts](/core/mesh.md), [materials/lit-material.ts](/materials/lit-material.md)).
- The specific logic for terrain height calculation ([terrain/terrain-behaviour.ts](/terrain/terrain-behaviour.md)).
- The definition of grass kinds or tile structures ([./grass-tiles.ts](/src/terrain/grass-tiles.ts), [./terrain-prop-tiles.ts](/src/terrain/terrain-prop-tiles.ts)).

## How it works
### Refreshing Grass Tiles
1. `refresh()` is called on every frame update.
2. It resolves the current set of drawable grass kinds via `resolveKinds()`.
3. It determines the camera position (`eye`) and the terrain height at that position.
4. It calculates the effective rendering `reach` based on the camera's vertical distance (`above`) and the configured `radius`, scaled by `EngineQuality.scale()`.
5. It iterates over a calculated set of required tile coordinates (`order`) within the reach, sorted by distance.
6. For each required tile, it checks if a tile exists in `this.tiles` and if its key matches the current state key (`key`).
7. If the tile is missing or the key is different, and `holdDuringStrokes` is false, the tile is dropped and recreated via `make()`.
8. For existing tiles, the draw count for each part is adjusted based on the falloff factor calculated by `GrassTiles.falloff()`.
9. Finally, it iterates over `this.tiles` to drop any tiles that are no longer within the calculated required set (`want`).

### Creating Grass Tiles (Built-in Kinds)
1. If no custom entries are enabled, `make()` calls `GrassTiles.create()` to generate data based on terrain coverage (`Biomes.cover`).
2. If only one kind is present, the resulting data is used directly.
3. If multiple kinds are present, `GrassTiles.split()` distributes the coverage data across the different kinds based on `patches`.
4. Each resulting group is converted into a `GrassTile` part using `kindPart()`, which instantiates a `SceneEntity` and `InstancedMeshRendererBehaviour`.

### Creating Grass Tiles (Library Props)
1. If custom entries are enabled, `makeFromEntries()` is called.
2. It filters enabled entries and retrieves corresponding assets from `this.library`.
3. `PropTiles.create()` generates coverage data using the scaled properties of the enabled props.
4. For each group, if the entry is a built-in prop, it is converted to a `kindPart()` using the relevant `DrawnKind`.
5. If the entry is a library prop, `PropTiles.splitVariants()` is used, and for each variant, a `PropDraws` object is created, adding a new entity to the scene.

## Changing it
### Modifying Grass Appearance (Kinds/Materials)
1. Update the `kinds` array in `TerrainGrassBehaviour`.
2. Ensure `GrassKind` properties (e.g., `color`, `weight`) are correct.
3. Call `rebuild()` to force a recalculation of `drawnKinds` and tile generation.

### Changing Grass Placement Radius/Density
1. Modify the `radius` or `density` properties on the `TerrainGrassBehaviour` instance.
2. Call `applyTerrainQuality(q)` if these values are driven by `TerrainQuality` settings, or call `rebuild()` if they are set directly.

### Switching to Custom Prop Rendering
1. Populate the `entries` array with `TerrainPropEntry` objects, ensuring the asset paths are correct and `enabled` is true.
2. Ensure the `PropLibrary` is correctly initialized and contains the necessary assets.
3. Call `rebuild()` to trigger the switch from `make()` to `makeFromEntries()`.

## Contracts & pitfalls
- The `key` used for tile identification (`chunk.heightVersion:chunk.splatVersion:chunk.plantsVersion:chunk.biomeVersion:numbers`) must accurately reflect all parameters that affect grass placement; changing any underlying terrain version will force a rebuild.
- The `wind` vector must be set *before* the first tiles are made for correct rendering.
- When using library props, the `PropLibrary` must be correctly populated, or the system will fall back to built-in kinds.
- The `resolveKinds()` method relies on `JSON.stringify` of `kinds` and `patches` to generate `kindsKey`; ensure these structures are stable for caching to work.

## Configuration
No configuration.
