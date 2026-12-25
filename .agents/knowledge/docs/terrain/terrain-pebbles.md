# TerrainPebblesBehaviour (`src/terrain/terrain-pebbles.ts`)

This file manages the procedural generation, rendering, and dynamic updating of small stone pebbles distributed across the terrain surface near the camera.

## Look here to
- How to force a complete recalculation and regeneration of all pebble tiles using `rebuild()`.
- Where to find the configuration options like `radius`, `density`, and `autoFill` for pebble placement.
- How to implement custom pebble sets by modifying the `entries` array and ensuring the correct `libraryKey` is generated.
- How to modify the visual appearance by changing the `color` property and triggering a material rebuild via `resolveLooks()`.
- What logic controls whether pebbles are rendered using built-in stones or custom prop entries.
- How to ensure pebble colliders are correctly added or removed based on distance using `syncColliders()`.

## Not here
- The definition of a single pebble tile's data structure (`PebbleTile` interface).
- The specific geometry data for the stone meshes (`RockMesh`).
- The logic for determining which biomes cover a specific terrain coordinate (`Biomes.cover`).
- The core physics integration for sphere colliders (`ColliderBehaviour` in `physics/collider-behaviour.md`).

## How it works
### Initializing the Behaviour
1. The `TerrainPebblesBehaviour` is instantiated, creating a `PropLibrary` instance using the provided `WebGL2RenderingContext`.
2. The `constructor` sets up internal state, including initializing the `library`.

### Updating Pebble Tiles (Refresh Cycle)
1. `update(elapsed)` calls `refresh()`.
2. `refresh()` checks for the existence of `TerrainBehaviour` and `Camera.mainCamera`.
3. It calculates the camera's position (`eye`) and determines the local coordinates relative to the terrain.
4. It calculates the effective rendering `radius` and `density` using `EngineQuality.scale()`.
5. It iterates over a calculated bounding box of tiles (`t0x` to `t1x`, `t0z` to `t1z`) within the reach.
6. For each potential tile, it calculates a unique `key` based on terrain state and behaviour settings.
7. If a tile is missing or its key has changed, and `holdDuringStrokes` is false, it calls `make()` to generate a new tile, dropping the old one first.
8. For existing tiles, it calculates the falloff factor (`f`) using `GrassTiles.falloff()`.
9. It updates the draw count and LOD for each part within the tile based on the falloff factor.
10. It calls `syncColliders()` to manage the presence of sphere colliders based on the falloff factor.
11. Finally, it iterates over all current tiles and drops any that are outside the calculated `want` set.

### Generating a Tile from Built-in Stones
1. `make()` is called, and if `entries` are empty, it calls `PebbleTiles.create()` using the terrain grid and a biome coverage function.
2. It iterates over the resulting groups, calling `stonePart()` for each group to create the rendering parts.

### Generating a Tile from Custom Entries
1. `makeFromEntries()` is called, filtering for enabled `TerrainPropEntry`s.
2. It maps enabled entries to their corresponding assets in the `PropLibrary`.
3. It calculates scaled rules for each entry, applying `this.maxSlope` if slope is undefined.
4. It calls `PropTiles.create()` using the terrain grid and the calculated rules.
5. It iterates over the resulting groups, creating sphere colliders if the asset has a set, and for custom props, it creates `PropDraws` and adds them to the scene.

## Changing it
### Adjusting Pebble Rendering Distance
1. Modify the `radius` property in `TerrainPebblesBehaviour`.
2. Ensure the `EngineQuality.scale` call inside `refresh()` correctly uses the new value if scaling is intended.

### Changing Stone Appearance
1. Modify the `color` array property in `TerrainPebblesBehaviour`.
2. Call `resolveLooks()` manually or ensure the change triggers a refresh to rebuild the `LitMaterial`.

### Enabling/Disabling Custom Prop Sets
1. Modify the `entries` array, adding or removing `TerrainPropEntry` objects.
2. If adding/removing entries, ensure the `libraryKey` is correctly recalculated by observing changes to `this.entries` to trigger a full refresh.

## Contracts & pitfalls
- The `refresh()` method relies heavily on `Camera.mainCamera` being available and having a valid `transform.worldPosition`.
- The `key` generation in `refresh()` requires that `terrain.grid` and its versions (`heightVersion`, `splatVersion`, etc.) are stable for a given coordinate to prevent unnecessary tile regeneration.
- If `this.colliders` is true, the physics system relies on `PhysicsWorld.main` existing and the tile having at least one sphere to justify collider creation in `syncColliders()`.
- The `stonePart()` method assumes `this.material` is not null when creating the `LitShader`.
- The `makeFromEntries` method assumes that if `set` exists, `set?.lods` is an array, otherwise it skips LOD splitting.

## Configuration
No configuration.
