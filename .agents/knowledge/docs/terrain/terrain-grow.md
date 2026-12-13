# Terrain Grow (`src/terrain/terrain-grow.ts`)

This file is responsible for calculating and filling the height data for a new terrain chunk by blending its generated relief against the existing heights of neighboring chunks.

## Look here to
- How to ensure a new chunk's border heights correctly match existing terrain neighbors.
- Where to adjust the blending distance (`blend`) when generating terrain.
- How to force a recalculation or update of a chunk's height data.
- What the input `relief` function must represent for correct blending.

## Not here
- The definition of `TerrainChunkData` or `TerrainGrid` structure ([./terrain-data.md](/src/terrain/terrain-data.md)).
- The logic for querying neighbors or checking chunk existence ([TerrainGrid.get](/src/terrain/terrain-data.md)).

## How it works
### Filling a Chunk
1. The function first retrieves the target chunk `c` from the `grid` using its coordinates (`cx`, `cz`).
2. It identifies all border vertices (`anchors`) shared with neighbors that have sufficient data (checked via `grid.holders(...)`). For each anchor, it calculates the height difference (`off`) between the existing neighbor height and the relief height at that point.
3. It iterates over all internal vertices of the chunk (where `shared[j * n1 + i]` is false).
4. For each internal vertex, it calculates a weighted average of the height offsets (`sum / weights`) from all nearby anchors within the `reach` distance.
5. A fade factor (`fade`) is calculated based on the distance to the nearest anchor to smoothly transition the blended height.
6. The final height `h` is set to the base relief plus the weighted, faded offset, and the chunk's `heightVersion` is incremented.

## Changing it
### Adjusting the Blending Radius
1. Modify the `blend` parameter passed to `fillChunk` to change the influence radius.
2. If changing `blend`, ensure that the corresponding terrain generation logic calling `fillChunk` is updated to pass the new value.

## Contracts & pitfalls
- The input `grid` must already contain the target chunk `(cx, cz)` and its neighbors must be populated for border height checks to succeed.
- The `relief` function must provide a sensible height value for the chunk's origin points, as this serves as the base height before blending.
- The function relies on `grid.holders(cx * n + i, cz * n + j).length < 2` to determine if a border vertex is shared and valid for anchoring.
- The calculation of the fade factor relies on the assumption that `reach` (derived from `blend / s`) is positive.

## Configuration
No configuration.
