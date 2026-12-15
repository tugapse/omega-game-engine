# Terrain Grow (`src/terrain/terrain-grow.ts`)

This file is responsible for calculating and filling the height values of a terrain chunk by blending a provided relief function against the known heights of its neighboring chunks.

## Look here to
- How to force a specific height value at a border vertex during chunk filling.
- What the `blend` distance parameter controls during the height calculation.
- Where to find the initial height values from neighboring chunks before blending occurs.
- How to check if a chunk exists at specific coordinates before attempting to fill it.

## Not here
- The definition of `TerrainChunkData` or `TerrainGrid` structure ([./terrain-data.md](/src/terrain/terrain-data.md)).
- The overall terrain generation pipeline entry point ([./index.md](/index.md)).

## How it works
### Filling a chunk using relief and border blending
1. The function first retrieves the `TerrainChunkData` (`c`) for the given chunk coordinates (`cx`, `cz`) from the `grid`. If the chunk is missing, it throws an error.
2. It iterates over the chunk's border vertices to identify "anchors"—points where neighboring chunks hold height data. For each anchor, it calculates the difference (`off`) between the neighbor's height and the height predicted by the input `relief` function at that point.
3. It then iterates over every internal vertex (`i`, `j`) of the chunk.
4. For each internal vertex, it calculates the base height using the `relief` function.
5. It checks all identified `anchors` to see if they are within the `reach` distance (derived from `blend`).
6. If anchors are within reach, it calculates a weighted average of the height offsets (`sum / weights`) from those anchors, applying a fade factor based on the distance to the nearest anchor (`fade`).
7. The final height (`h`) is the base height plus the weighted offset, which is then stored in `c.heights`.
8. Finally, `c.heightVersion` is incremented, and the modified chunk data is returned.

## Changing it
### Adjusting the blending influence radius
1. Modify the default value of `blend` in the function signature of `fillChunk`.
2. If the change affects how far the blending calculation reaches, review the calculation of `reach = blend / s`.
3. Ensure that any calling code that relies on the default `blend = 32` is updated or documented.

### Modifying how border height differences are calculated
1. Locate the loop that populates the `anchors` array.
2. Change the calculation of `off` within the loop: `c.heights[j * n1 + i] - relief(c.originX + i * s, c.originZ + j * s)`.
3. This change alters how the input `relief` is compared against the existing border heights held in `c.heights`.

## Contracts & pitfalls
- The function assumes that the `TerrainGrid` passed in has already been populated with neighbor border heights for the chunk at `(cx, cz)`.
- The calculation relies on `grid.holders(cx * n + i, cz * n + j).length >= 2` to determine if a vertex is a valid anchor point.
- The blending logic uses inverse distance weighting (`w = 1 / (d2 * d2)`), which can lead to instability or extreme values if anchors are extremely close to the target vertex.
- The `fade` calculation uses a specific cubic interpolation (`1 - t * t * (3 - 2 * t)`), which must be maintained if the blending behavior is to remain consistent.

## Configuration
No configuration.
