# TerrainChunkData (`src/terrain/terrain-data.ts`)

This file defines the core data structures for representing terrain, including individual chunks (`TerrainChunkData`) and the global collection of these chunks (`TerrainGrid`).

## Look here to
- How to calculate the height at a specific local point (u, v) within a chunk.
- Where to find the global coordinates (gi, gj) associated with a specific chunk vertex.
- How to modify the holes (openings) in a chunk and ensure related systems update.
- What the `TerrainGrid` requires for its resolution setting.
- How to retrieve the surface normal at a specific terrain-space coordinate (x, z).

## Not here
- The definition of `BiomeOverride` or how biomes are applied, which is handled by the terrain system ([terrain/terrain-biomes.md](/src/terrain/terrain-biomes.md)).
- The main entry point for terrain operations, which is managed by the overall terrain system ([index.md](/index.md)).

## How it works
### TerrainChunkData Initialization
1. A `TerrainChunkData` instance is created with its chunk coordinates (`cx`, `cz`) and `TerrainSettings`.
2. `heights` array is initialized to hold $(N+1)^2$ height values.
3. `splat` arrays are initialized to hold two RGBA8 textures of size `splatResolution` squared.

### TerrainGrid Addition
1. `TerrainGrid.add(cx, cz, height)` checks if a chunk already exists at the given coordinates.
2. If new, a `TerrainChunkData` is created and initialized with a flat `height`.
3. The code iterates over the four border vertices of the new chunk.
4. For each border vertex, `sharedHeight` is called to find the height from an adjacent chunk, and this value is copied into the new chunk's `heights` array.

### TerrainGrid Height Query (Terrain Space)
1. `TerrainGrid.heightAt(x, z)` first calls `cellAt(x, z)` to find the containing chunk coordinates (`cx`, `cz`).
2. It retrieves the chunk `c` using `this.get(cx, cz)`.
3. If the chunk exists, `c.heightAtLocal(x - c.originX, z - c.originZ)` is called to calculate the interpolated height.

### TerrainGrid Global Vertex Height Query
1. `TerrainGrid.vertexHeight(gi, gj)` calls `holders(gi, gj)` to find all chunks containing the global vertex.
2. If holders exist, it takes the first result `[c, i, j]` and returns the height from `c.heights` at the calculated local index.

## Changing it
### Adjusting Terrain Resolution
1. Modify the `resolution` value in `DEFAULT_TERRAIN_SETTINGS` or pass a custom `TerrainSettings` object to `TerrainGrid` constructor.
2. Ensure any dependent systems that rely on the resolution being a power of two are updated, as `TerrainGrid` constructor validates this.

### Modifying Border Sharing Logic
1. Change the border copying logic within `TerrainGrid.add` by altering the loop conditions or the call to `sharedHeight`.
2. If the logic changes, ensure that the calculation within `sharedHeight` correctly identifies the neighboring chunk's data.

## Contracts & pitfalls
- Neighboring chunks must maintain synchronized border data; writes to shared borders must propagate to all copies.
- `heightVersion`, `splatVersion`, `holeVersion`, and `plantsVersion` must be incremented whenever the corresponding data (`heights`, `splat`, `holes`, `plants`) is modified to ensure renderers/colliders use fresh data.
- `TerrainGrid` resolution must be a power of two, enforced in the constructor.
- `setHole` and `setHoles` automatically increment `heightVersion` and `holeVersion`, which implies that hole changes affect collision/rendering systems even if heights are not explicitly changed.
- `heightAtLocal` uses bilinear interpolation based on the four surrounding vertices; this matches the mesh triangulation logic.

## Configuration
No configuration.
