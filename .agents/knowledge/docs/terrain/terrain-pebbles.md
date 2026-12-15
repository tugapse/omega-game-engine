# TerrainPebblesBehaviour (`src/terrain/terrain-pebbles.ts`)

This file manages the generation, rendering, and updating of small, non-colliding stone pebbles across the terrain surface near the camera, handling both built-in and custom prop placements.

## Look here to
- How do I change the maximum rendering distance for pebbles?
- Where is the configuration for pebble density and size located?
- How can I force a complete recalculation of all pebble tiles?
- How are the collision spheres for placed pebbles generated and managed?
- What are the options for overriding default pebble generation parameters per tile?

## Not here
- The specific geometry or rendering pipeline for the pebble meshes: defined in `core/mesh.ts` and used by `behaviours/renderer/instanced-mesh-renderer-behaviour.ts`.
- The definition of the terrain grid structure: found in `src/terrain/terrain-data.ts`.
- The logic for calculating biome coverage: handled by `src/terrain/terrain-biomes.ts`.

## How it works
### Pebble Tile Refresh Flow
1. `TerrainPebblesBehaviour.update()` calls `refresh()`.
2. `refresh()` determines the camera's world position (`eye`) and calculates the reachable area based on `radius` (scaled by `EngineQuality.scale`).
3. It iterates over a calculated set of candidate tiles (`order`) within the reach, sorted by distance.
4. For each candidate tile, it checks if a tile already exists in `this.tiles` matching the current state key (`key`).
5. If the tile is new or the state has changed (and `holdDuringStrokes` is false), `this.make()` is called to generate the tile data.
6. If the tile exists, its rendering count (`p.renderer.drawCount`) is adjusted based on grass falloff (`grassFalloff`), and colliders are synchronized using `syncColliders()`.
7. Finally, `refresh()` iterates over `this.tiles` to drop any tiles that fall outside the calculated `want` set.

### Tile Generation Flow (Default/Built-in)
1. `this.make()` calls `pebbleTile()` using the terrain's `PebbleGround` context.
2. `pebbleTile()` iterates over grid cells within the tile area, applying multiple checks (water level, slope, layer suitability via `ground.cover()`, painted data).
3. If a cell passes checks, it generates an instance using `packInstance()` and adds it to the variant's data array.
4. After iteration, `pebbleTile()` shuffles the instance data within each variant's buffer.
5. `this.make()` then converts the resulting data into `PebbleTile` parts, calling `this.stonePart()` for rendering.

### Tile Generation Flow (Prop Entries)
1. If `this.entries` contains enabled props, `this.makeFromEntries()` is called.
2. This function uses `entryTile()` to determine suitable placements based on prop rules and terrain data.
3. For each group, it checks if the prop set (`set`) exists in `this.library`.
4. If the prop is built-in (`BUILTIN_PROP`), specific height adjustments are made, and `splitVariants()` is used to create parts.
5. If it's a custom prop, `splitVariants()` is used, and `makePropDraw()` is called to create the rendering entity.

## Changing it
### Adjusting Pebble Density and Size
1. Modify `DEFAULT_PEBBLES.density` or `DEFAULT_PEBBLES.size` in `src/terrain/terrain-pebbles.ts`.
2. If you want to change the default, ensure the change is reflected in `TerrainPebblesBehaviour` properties if they are overridden at runtime.
3. If you are using custom props, ensure the `PebbleOptions` passed to `pebbleTile` override these defaults.

### Changing Pebble Collision Behavior
1. Modify the `colliders` property in `TerrainPebblesBehaviour` to control if sphere colliders are generated.
2. If changing collision logic, review `stoneSpheres()` to ensure the sphere calculation (`c.radius * scale`) remains correct relative to the prop's footprint.

### Modifying Pebble Placement Rules (Layer/Slope)
1. Adjust `DEFAULT_PEBBLES.layers` or `DEFAULT_PEBBLES.maxSlope` to change which terrain types are considered.
2. If using custom props, modify the rules passed to `entryTile` within `makeFromEntries` to change placement criteria.

## Contracts & pitfalls
- The `refresh()` method relies heavily on `EngineQuality.scale` to determine the effective rendering `radius` and `density`; changes to that scaling logic will affect rendering scope.
- Tile state uniqueness (`key`) depends on `chunk.heightVersion`, `chunk.splatVersion`, etc.; if the underlying terrain data versions change without updating these, tiles might be unnecessarily rebuilt or fail to update correctly.
- `stoneSpheres()` assumes that if `c.kind` is 'sphere', the collision radius is derived from `c.radius` scaled by the instance's scale factor.
- `pebbleTile()` performs a complex filtering sequence: `fit` (layer/painted) must be positive, and the slope check must pass, before instance generation begins.
- `TerrainPebblesBehaviour.update()` is the primary driver; if this is skipped, pebbles will not refresh based on camera movement.

## Configuration
No configuration.
