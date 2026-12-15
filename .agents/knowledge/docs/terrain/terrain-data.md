# TerrainChunkData (`src/terrain/terrain-data.ts`)

This file defines the structure and methods for managing terrain data, including individual chunks, the grid holding them, and utility functions for height interpolation and encoding/decoding.

## Look here to
- How do I query the height or normal at a specific world coordinate (x, z)?
- Where is the logic for ensuring shared border vertices between chunks match?
- How do I modify the hole mask or plant mask for a specific chunk?
- What are the constraints on `resolution` when initializing a `TerrainGrid`?
- How is the surface normal calculated at a world coordinate?

## Not here
- The definition of `BiomeOverride` or its usage in the grid is handled by the structure of the grid itself ([terrain/terrain-data.ts](/src/terrain/terrain-data.ts.md)).
- The core logic for terrain generation or noise functions is not present here.
- The overall system entry points or high-level routing are defined in [index.ts](/index.md).

## How it works
### TerrainChunkData Initialization
1. A `TerrainChunkData` is instantiated with chunk coordinates (`cx`, `cz`) and `TerrainSettings`.
2. `heights` (`Float32Array`) and `splat` (`[Uint8Array, Uint8Array]`) are initialized based on `settings.resolution` and `settings.splatResolution`.

### Height Interpolation (World Space)
1. `TerrainGrid.heightAt(x, z)` calls `TerrainGrid.cellAt(x, z)` to find the containing chunk (`c`).
2. If found, it calls `c.heightAtLocal(u, v)`, which calculates fractional coordinates (`gx`, `gz`) within the cell.
3. `c.heightAtLocal` then calls `cellHeight` using the four surrounding vertex heights (`this.vertex(...)`) and the fractional coordinates to return the interpolated height.

### Global Vertex Height Retrieval
1. `TerrainGrid.vertexHeight(gi, gj)` calls `TerrainGrid.holders(gi, gj)` to find all chunks covering the global vertex.
2. It takes the first returned chunk (`c`) and uses its local index (`i`, `j`) to retrieve the height from `c.heights`.

### TerrainGrid Chunk Addition
1. `TerrainGrid.add(cx, cz, height)` checks if the chunk exists; if not, it creates a new `TerrainChunkData`.
2. The chunk's `heights` are filled with the initial `height`.
3. The code iterates over the four border vertices of the new chunk.
4. For each border vertex, it calls `this.sharedHeight` to find the height from any existing neighbor chunk, ensuring border consistency, and updates the new chunk's height.

## Changing it
### Adjusting Terrain Resolution
1. Modify `DEFAULT_TERRAIN_SETTINGS.resolution` or pass a custom `TerrainSettings` object to `TerrainGrid` constructor.
2. Ensure any downstream systems relying on `resolution` (e.g., `TerrainChunkData` constructor, `TerrainGrid` initialization checks) are updated to handle the new power-of-two value.

### Modifying Height Interpolation Logic
1. Change the implementation of `cellHeight(h00, h10, h01, h11, fx, fz)` in `src/terrain/terrain-data.ts`.
2. Verify that `TerrainChunkData.heightAtLocal` correctly passes the necessary corner heights and fractional coordinates to the modified `cellHeight`.

### Implementing a New Terrain Layer Type
1. Update `MAX_TERRAIN_LAYERS` if necessary.
2. Modify `TerrainChunkData.splat` structure or initialization if the number of layers changes.
3. Update `PLANT_CHANNELS` and related constants if the plant mask structure changes.

## Contracts & pitfalls
- Neighboring chunks must maintain border consistency; `TerrainGrid.add` enforces this by checking `sharedHeight`.
- Changes to `heights` or `holes` in a `TerrainChunkData` must increment `heightVersion` to notify renderers/colliders.
- Changes to `splat` or `plants` must increment `splatVersion` or `plantsVersion` respectively.
- `TerrainGrid` constructor requires `resolution` to be a power of two.
- `TerrainChunkData.setHole` increments both `holeVersion` and `heightVersion` because hole changes affect ground structure.
- `TerrainGrid.holders` logic relies on `gi % n === 0` to correctly identify vertices shared between chunks.

## Configuration
No configuration.
