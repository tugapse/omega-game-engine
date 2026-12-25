# TerrainChunkData (`src/terrain/terrain-data.ts`)

This file defines the data structure for a single, localized piece of terrain (a chunk) and a manager (`TerrainGrid`) for coordinating these chunks across a larger terrain map.

## Look here to
- How to query the height at a specific world-space coordinate (x, z) using `TerrainGrid.heightAt(x, z)`.
- Where to find the data structure holding height, splat, and hole information for one chunk (`TerrainChunkData`).
- How to calculate the surface normal at a world-space point using `TerrainGrid.normalAt(x, z, out)`.
- How to ensure height consistency across chunk borders when adding a new chunk (`TerrainGrid.add`).
- Where to find the default parameters for terrain generation (`DEFAULT_TERRAIN_SETTINGS`).

## Not here
- The definition of a biome override region, which is managed by `TerrainGrid.biomeOverrides()`.
- The specific logic for interpolating height between four vertices, which is delegated to `TerrainHeights.inCell`.
- The mechanism for determining which chunks share a specific global vertex, handled by `TerrainGrid.holders()`.

## How it works
### TerrainGrid Initialization and Querying
1. `TerrainGrid` is initialized with `TerrainSettings` (defaulting to `DEFAULT_TERRAIN_SETTINGS`).
2. To query a world-space point (x, z), `TerrainGrid.cellAt(x, z)` determines the containing chunk coordinates (cx, cz).
3. `TerrainGrid.get(cx, cz)` retrieves the `TerrainChunkData` instance.
4. If found, `TerrainChunkData.heightAtLocal(u, v)` calculates the interpolated height using `TerrainHeights.inCell` based on local coordinates derived from (x, z) and the chunk's origin.
5. For normals, `TerrainGrid.normalAt(x, z, out)` samples heights from adjacent vertices (using `vertexHeight`) and calculates the normal vector using weighted averaging.

### Global Vertex Height Setting
1. To set a height at a global vertex (gi, gj), `TerrainGrid.holders(gi, gj)` identifies all chunks holding that vertex.
2. The height is then written to the `heights` array of every identified chunk using `TerrainChunkData.heights[j * n1 + i] = height`.
3. The `heightVersion` of each affected chunk is incremented.

### Chunk Addition
1. `TerrainGrid.add(cx, cz, height)` checks if a chunk exists; if not, it creates a new `TerrainChunkData` instance.
2. The new chunk's heights are initialized to `height`.
3. Border vertices are explicitly checked against neighbors using `sharedHeight` to ensure continuity before the chunk is added to the internal map.

## Changing it
### Modifying Terrain Resolution or Size
1. Update `DEFAULT_TERRAIN_SETTINGS` or pass custom `TerrainSettings` to `TerrainGrid` constructor.
2. If changing resolution, ensure all dependent systems (e.g., rendering, physics) are aware of the new `resolution` and `size` values, as these affect vertex counts and world scaling.

### Altering Hole/Plant Data Persistence
1. To change how holes are managed, modify `TerrainChunkData.setHole` or `TerrainChunkData.setHoles`.
2. Remember that setting holes automatically increments `heightVersion` and `holeVersion`, which other systems rely on for invalidation.
3. If changing plant data, modify `TerrainChunkData.setPlants`, ensuring the new mask size matches `s * s * PLANT_CHANNELS`.

## Contracts & pitfalls
- **Border Consistency:** When using `TerrainGrid.add`, the `sharedHeight` logic ensures border vertices match neighbors; bypassing this risks visual seams.
- **Version Tracking:** Changes to `holes` or `plants` automatically increment `heightVersion` and `holeVersion` respectively; dependent systems must respect these version checks for data freshness.
- **Coordinate Systems:** Be precise when mixing local coordinates (used in `TerrainChunkData` methods) and world/global coordinates (used in `TerrainGrid` methods).
- **Vertex Sharing:** `TerrainGrid.holders(gi, gj)` can return 1, 2, or 4 chunks for a vertex; `setVertexHeight` correctly updates all holders.

## Configuration
No configuration.
