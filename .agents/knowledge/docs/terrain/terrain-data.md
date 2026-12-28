# TerrainChunkData (`src/terrain/terrain-data.ts`)

This file defines the data structure for a single terrain chunk, managing its height map, splat textures, hole masks, and plant data, and provides utilities for querying terrain properties in local and world space.

## Look here to
- How do I calculate the height at a specific world coordinate (x, z)?
- Where is the logic to ensure border vertices match between adjacent chunks?
- How can I modify the hole mask for a chunk, and what triggers a height update?
- What are the methods for querying terrain features (height, holes, plants) at world coordinates?
- How is the surface normal calculated for a world point (x, z)?

## Not here
- The overall management of multiple chunks across the world grid is handled by the `TerrainGrid` ([TerrainGrid](/terrain/terrain-data.ts)).
- The specific definition of biome overrides is found in the `BiomeOverride` type imported from [terrain/terrain-biomes.md](/terrain/terrain-biomes.md).
- The specific channel definitions for plants are in [terrain/plant-channels.ts](/terrain/plant-channels.ts).

## How it works
### Creating a Chunk
1. Instantiate `TerrainChunkData` with chunk coordinates (`cx`, `cz`) and `TerrainSettings`.
2. Initialize `heights` as a `Float32Array` of size $(N+1)^2$.
3. Initialize `splat` as two `Uint8Array`s of size $S^2 \times 4$.

### Querying Height at Local Coordinates
1. Call `heightAtLocal(u, v)` with local metres $(u, v)$.
2. Calculate grid indices $(gx, gz)$ based on spacing.
3. Clamp $(gx, gz)$ to $[0, N]$.
4. Determine cell indices $(i, j)$ by flooring $(gx, gz)$.
5. Use `TerrainHeights.inCell` to interpolate height using four surrounding vertices.

### Setting Holes
1. Call `setHole(i, j, hole)` to modify a single cell state.
2. If setting a hole to ground (`hole=false`) and no holes remain, `this.holes` is set to `null`.
3. `holeVersion` and `heightVersion` are incremented upon change.
4. `setHoles(mask)` replaces the entire mask, incrementing versions.

### Querying World Space Features
1. To get height/plants/holes at world $(x, z)$, first use `TerrainGrid.cellAt(x, z)` to find chunk coordinates $(cx, cz)$.
2. Retrieve the chunk using `TerrainGrid.get(cx, cz)`.
3. Calculate local coordinates $(u, v)$ by subtracting the chunk's origin.
4. Call the respective local query method on the chunk instance.

## Changing it
### Adjusting Terrain Resolution or Size
1. Modify `DEFAULT_TERRAIN_SETTINGS` or the `settings` passed to `TerrainChunkData` constructor.
2. If changing resolution, ensure any dependent systems (like `TerrainGrid`) are re-initialized, as the size of `heights` and `splat` arrays depends on `resolution`.

### Changing Hole/Plant Data Structure
1. Modify the structure of `holes` or `plants` in `TerrainChunkData` (e.g., changing `Uint8Array` to another type).
2. Update the validation logic in `setHoles` and `setPlants` to match the new expected byte lengths.
3. Update the versioning logic in `setHoles` and `setPlants` if versioning needs to change.

## Contracts & pitfalls
- Border sharing: Neighboring chunks must maintain identical height values at shared vertices; `TerrainGrid.add` handles this initialization.
- Versioning: Changes to `holes`, `plants`, or `biomeMap` must increment the corresponding version (`holeVersion`, `plantsVersion`, `biomeVersion`), which drives dependent systems.
- Hole state: Setting a cell to ground (`hole=false`) and having no holes remaining results in `this.holes` being set to `null`.
- Height calculation: `heightAtLocal` relies on `TerrainHeights.inCell` for interpolation, which requires four surrounding vertex heights.
- Plant normalization: `plantsAtLocal` uses `PLANTS_NEUTRAL` as a baseline for normalization, assuming values are within the expected range.

## Configuration
No configuration.
