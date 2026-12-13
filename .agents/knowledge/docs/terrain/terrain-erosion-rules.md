# TerrainErosionRules (`src/terrain/terrain-erosion-rules.ts`)

This file defines the configuration structure (`ErosionRules`) and the logic for applying hydraulic and thermal erosion effects to terrain data.

## Look here to
- How do I configure the hydraulic (`drops`, `strength`) or thermal (`thermal`, `talus`) erosion parameters?
- Where is the `ErosionRules` interface defined and what are its fields?
- How is the erosion applied to specific chunks or the entire terrain?
- What is the difference between `apply()` when `inStroke` is true versus false?
- How does the `ruleWeight` function determine if erosion should act at a specific point?

## Not here
- The definition of `TerrainGrid` or `TerrainChunkData` structures ([terrain/terrain-data.md]).
- The implementation of the core water drop erosion (`erode` function) ([./terrain-erosion.ts]).
- The implementation of the terrain's base behavior ([behaviours/entity-behaviour.md]).

## How it works
### Applying Erosion via `TerrainErosionBehaviour.apply()`
1. The `apply` method is called, taking optional `chunks` and `inStroke` flags.
2. If `inStroke` is false, `t.beginStroke('heights')` is called to start an undo step.
3. Neighboring chunks around the target `chunks` are saved to `t.history.save()` to ensure borders are preserved.
4. `erodeByRules` is called using the behaviour's `rules` and the provided `chunks`.
5. If `inStroke` is false, `t.endStroke()` is called.
6. `erodeByRules` calculates weights, runs hydraulic erosion (`erode`), runs thermal erosion (`thermalErosion`), and then blends the results back into the original heights.

### Thermal Erosion Flow (`thermalErosion`)
1. The function determines the bounding box (`gi0`, `gj0`, `gi1`, `gj1`) encompassing all provided `chunks` plus a margin.
2. Initial heights are copied into `hs` array, and a `has` array marks valid vertices.
3. The process iterates for the specified number of `rounds`.
4. In each round, the sweep direction alternates (`flip = r % 2 === 1`).
5. For each valid vertex, it checks neighbors to find the lowest neighbor (`low`) that is steeper than the `talus` angle.
6. If a lower neighbor is found, the vertex moves half the excess height (`move = (drop - max) * 0.5`) to that neighbor, and both vertices are marked `dirty`.
7. After all rounds, the heights in `hs` corresponding to `dirty` vertices are written back to the `grid` using `grid.setVertexHeight`.

### Erosion Calculation Flow (`erodeByRules`)
1. The function merges `DEFAULT_EROSION_RULES` with any provided `rules` to create `r`.
2. It iterates over target `chunks` to calculate `ruleWeight` for every vertex, storing initial heights and weights in `before`.
3. If `r.drops > 0`, hydraulic erosion is applied to each chunk using `erode`.
4. Thermal erosion is applied using `thermalErosion`.
5. Finally, for every chunk, the new height is calculated as: `b.heights[k] + (c.heights[k] - b.heights[k]) * b.weights[k]`.

## Changing it
### Adjusting Erosion Parameters
1. Modify the `rules` property on an instance of `TerrainErosionBehaviour` to change `drops`, `strength`, `thermal`, or `talus`.
2. If you need a new default set of parameters, update `DEFAULT_EROSION_RULES`.

### Controlling Erosion Application Timing
1. Set `afterGenerate = true` on `TerrainErosionBehaviour` to trigger erosion after the relief generator runs.
2. Set `onGrow = true` on `TerrainErosionBehaviour` to trigger erosion when a new chunk is grown.

## Contracts & pitfalls
- `ruleWeight` relies on `ground.grid.heightAt(x, z)` and `ground.grid.normalAt(x, z, ...)` returning defined values for meaningful results.
- When using `erodeByRules`, if `only` chunks are provided, the function automatically calculates and saves weights for neighboring chunks (`others`) to ensure erosion fades correctly at borders.
- The blending in `erodeByRules` assumes that shared vertices between chunks have the same weight in both copies, which is guaranteed by the logic.
- `TerrainErosionBehaviour.apply()` saves all neighbors of the target chunks to the history stack if `inStroke` is false.

## Configuration
No configuration.
