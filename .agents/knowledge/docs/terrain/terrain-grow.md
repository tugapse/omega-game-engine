# TerrainGrowth (`src/terrain/terrain-grow.ts`)

This file provides the `TerrainGrowth` class, which is responsible for calculating and filling a terrain chunk's height data by blending a provided relief function with the existing heights of neighboring chunks.

## Look here to
- How to ensure a new chunk seamlessly meets its neighbors when applying a relief function.
- Where to find the logic for blending heights near chunk borders using the `blend` distance.
- How to trigger the height update and increment the `heightVersion` on a `TerrainChunkData`.
- What the specific error condition is if a chunk does not exist at the provided coordinates.

## Not here
- The definition of `TerrainGrid` or `TerrainChunkData` (see [terrain/terrain-data.md](/src/terrain/terrain-data.md)).
- The overall system entry point or routing logic (see [index.md](/index.md)).

## How it works
### Filling a Chunk with Relief
1. The `fillChunk` method is called with the `grid`, chunk coordinates (`cx`, `cz`), a `relief` function, and an optional `blend` distance.
2. It first retrieves the target chunk `c` from the `grid` and throws an error if it is missing.
3. It iterates over the chunk's borders to identify "anchors"—vertices shared with neighbors that have existing heights. These anchors record the difference (`off`) between the neighbor's height and the relief function's value at that point.
4. It then iterates over every vertex (`i`, `j`) within the chunk area.
5. For each vertex, it checks if it is an anchor point (skipping them).
6. It calculates the weighted average of the anchor offsets (`sum / weights`) for all anchors within the `reach` distance (derived from `blend`).
7. It applies a distance-based fade factor (`fade`) to this weighted average.
8. The final height `h` is calculated as the base relief value plus the faded, blended offset.
9. The calculated height `h` is stored in `c.heights`, and `c.heightVersion` is incremented before returning the modified chunk data.

## Changing it
### Adjusting the Blending Distance
1. Modify the default value of `blend` in the `fillChunk` signature if a system-wide default change is required.
2. If the blending logic needs to be conditional, modify the calculation of `reach = blend / s`.
3. Ensure that any calling code respects the `blend` parameter, as it directly controls the influence radius.

### Altering Anchor Identification
1. Modify the condition `grid.holders(cx * n + i, cz * n + j).length < 2` within the anchor loop to change which border vertices are considered anchors.
2. If the definition of "shared" vertices needs to change, modify the logic that populates the `shared` array.

## Contracts & pitfalls
- The input `grid` must contain the chunk at `(cx, cz)`, or an `Error` will be thrown.
- The calculation relies on `grid.settings.resolution` (`n`) and `c.spacing` (`s`) being consistent for correct coordinate mapping.
- The blending logic assumes that the anchor heights are reliable representations of the neighbor's height at the shared vertex.
- The fade factor calculation uses `Math.min(Math.sqrt(nearest) / reach, 1)` which caps the influence, ensuring heights do not diverge infinitely far from the border.

## Configuration
No configuration.
