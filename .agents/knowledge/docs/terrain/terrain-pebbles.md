# TerrainPebblesBehaviour (`src/terrain/terrain-pebbles.ts`)

This file manages the generation, rendering, and updating of small stone pebbles scattered across the terrain surface near the camera, handling both built-in and custom prop-based stone placements.

## Look here to
- How to force a complete recalculation and regeneration of all pebble tiles?
- Where is the logic to determine which tiles should be visible based on camera distance?
- How do I modify the visual appearance (color, material) of the pebbles?
- How can I integrate custom prop definitions into the pebble generation?
- What controls the maximum rendering distance for the pebbles?
- How is the pebble tile state identified for saving/loading?

## Not here
- The definition of a single pebble tile's data structure (`PebbleTile`).
- The specific implementation details of the underlying rock mesh geometry (`RockMesh`).
- The logic for biome coverage used during tile generation (`Biomes`).
- The definition of terrain properties used for filtering (`TerrainPropEntry`).

## How it works
### Initializing the Behaviour
1. `TerrainPebblesBehaviour.instanciate(gl)` creates the instance, initializing `PropLibrary`.
2. The constructor sets up internal state and registers serialization ignore keys.

### Updating and Refreshing Pebbles
1. `update(elapsed)` calls `refresh()` to update the pebble state based on elapsed time.
2. `refresh()` checks for the existence of `terrain` and `Camera.mainCamera`.
3. It calculates the camera's local position relative to the terrain and determines the rendering reach (`reach`) based on camera height (`above`).
4. It iterates over potential tile coordinates within the calculated reach, adding them to the `want` set.
5. For each tile, it checks if the tile exists in `this.tiles` and if its state key (`key`) matches the current terrain state.
6. If the tile is new or stale, it calls `make()` (or `makeFromEntries()` if custom props are enabled), increments `made`, and sets `this.madeNow`.
7. If the tile exists, it calculates the falloff factor (`f`) using `GrassTiles.falloff` and updates the renderer's draw count and LOD for its parts.
8. `syncColliders()` is called to manage the creation or destruction of sphere colliders based on the falloff factor.
9. Finally, it iterates over `this.tiles` to drop any tiles not present in the `want` set.

### Tile Generation (Built-in vs. Prop)
1. `make()` checks if any custom `this.entries` are enabled.
2. If custom entries are enabled, it calls `makeFromEntries()`.
3. If no custom entries are enabled, it calls `PebbleTiles.create()` using biome coverage and generates the tile structure.
4. `makeFromEntries()` processes enabled entries, scaling properties and creating groups via `PropTiles.create()`.
5. For each group, it either generates built-in stone parts (modifying data in place) or creates instances using `PropDraws.create()` for custom props.

## Changing it
### Adjusting Pebble Rendering Distance
1. Modify the `radius` property in `TerrainPebblesBehaviour` to change the maximum rendering distance.
2. If the change requires different scaling, update the `EngineQuality.scale` usage within `refresh()`.

### Enabling/Disabling Custom Prop Integration
1. Modify the `entries` array to include or exclude `TerrainPropEntry` objects.
2. Ensure that the required `PropLibrary` is correctly populated with assets before calling `refresh()`.
3. If switching from built-in to prop-based, ensure `this.libraryKey` correctly reflects the change in `toJsonObject()`.

### Changing Pebble Appearance (Color/Material)
1. Modify the `color` property in `TerrainPebblesBehaviour`.
2. Call `resolveLooks()` to rebuild the `LitMaterial` and generate necessary `RockMesh` variants if they don't exist.

## Contracts & pitfalls
- The `refresh()` method relies heavily on `Camera.mainCamera` being available; if it is null, no pebbles are generated.
- Tile state integrity depends on the composite key: `chunk.heightVersion:chunk.splatVersion:chunk.plantsVersion:chunk.biomeVersion:numbers`. Changes to any terrain version will force a tile rebuild.
- Pebble rendering is explicitly set to have no shadows and no collision by default, unless `this.colliders` is explicitly managed via `syncColliders()`.
- The `autoFill` property dictates whether generation uses layer data or only painted data when custom props are active.
- `holdDuringStrokes` must be true if terrain modifications are occurring, otherwise, tiles might be dropped prematurely during updates.

## Configuration
No configuration.
