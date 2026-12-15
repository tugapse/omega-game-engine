# TerrainErosionRules (`src/terrain/terrain-erosion-rules.ts`)

This file defines the parameters, constraints, and core logic for simulating terrain erosion, including hydraulic and thermal effects, which can be applied to terrain entities.

## Look here to
- How do I configure the hydraulic (`drops`, `strength`) or thermal (`thermal`, `talus`) erosion simulation?
- Where is the logic to calculate the erosion weight based on slope and height bands?
- How do I apply erosion selectively to only a subset of terrain chunks?
- What are the default parameters for erosion rules (`DEFAULT_EROSION_RULES`)?
- How is the erosion applied when the behaviour is triggered after terrain generation (`afterGenerate`)?

## Not here
- The implementation of the core water drop simulation (`erode` is imported from `./terrain-erosion`).
- The definition of the terrain entity itself or its grid structure (`TerrainGrid` is imported from `./terrain-data`).
- The interface for entity behaviours (`EntityBehaviour` is imported from `../behaviours/entity-behaviour.ts`).

## How it works
### Calculating Erosion Weight
1. `ruleWeight` is called for a point $(x, z)$ using `ground` context and `rules`.
2. It retrieves the height $h$ and normal $n$ from `ground.grid`.
3. It calculates the slope from $n$ and uses `band` function against `rules.slope`.
4. It calculates the height band using `band` function against `rules.heights`.
5. The initial weight $w$ is the product of the slope and height bands.
6. If `rules.layers` are specified, it retrieves layer weights via `ground.layerWeightsAt` and multiplies $w$ by the sum of weights (capped at 1).
7. If `rules.biomes` are specified, it retrieves biome weights via `ground.biomeWeightsAt` and multiplies $w$ by the sum of weights (capped at 1).
8. The final weight $w$ is returned.

### Thermal Erosion Simulation
1. `thermalErosion` is called with the `grid`, target `chunks`, `rounds` (from `rules.thermal`), and `talus` angle.
2. It determines the bounding box for the affected vertices based on `chunks`.
3. It initializes height arrays (`hs`) and tracks affected vertices (`has`, `dirty`).
4. It iterates for the specified number of `rounds`, alternating sweep direction (`flip`).
5. In each iteration, it checks neighbors against the `talus` slope limit (converted to $\tan$).
6. If a vertex is steeper than the limit, half the excess height is moved to the lowest neighbor, updating `hs` and marking vertices as `dirty`.
7. Finally, it updates the `grid` vertex heights using the values in `hs` for all `dirty` vertices.

### Erosion Application Flow (`erodeByRules`)
1. The effective rules $r$ are created by merging `DEFAULT_EROSION_RULES` with provided `rules`.
2. The function identifies `chunks` to process and calculates `others` (neighboring chunks that need boundary fading).
3. For all relevant vertices, `ruleWeight` is called to determine the weight $w$.
4. If `others` exist, $w$ is attenuated using `smoothstep` based on distance to `others` via `toOthers`.
5. The initial heights and weights are saved in the `before` map for all affected chunks.
6. If `r.drops > 0`, the `erode` function is called for each chunk, using a random seed derived from chunk coordinates.
7. `thermalErosion` is called.
8. Heights are blended: $c.heights[k] = b.heights[k] + (c.heights[k] - b.heights[k]) \times b.weights[k]$.
9. All grid chunks increment `heightVersion`, and `touchAround` is called on the grid.

### Behaviour Application Flow (`TerrainErosionBehaviour.apply`)
1. The behaviour checks if an associated `TerrainBehaviour` (`t`) exists.
2. If `inStroke` is false, `t.beginStroke('heights')` is called.
3. It saves the state of all neighboring chunks (`saved`) by calling `t.history.save(o)`.
4. `erodeByRules` is called using the behaviour's `this.rules`.
5. If `inStroke` is false, `t.endStroke()` is called.

## Changing it
### Adjusting Hydraulic Erosion Parameters
1. Modify `DEFAULT_EROSION_RULES` within `src/terrain/terrain-erosion-rules.ts` to change `drops` or `strength`.
2. If applying custom rules, pass a `Partial<ErosionRules>` object to `erodeByRules` when calling `TerrainErosionBehaviour.apply`.

### Modifying Thermal Erosion Stability
1. Change the `talus` value in `DEFAULT_EROSION_RULES` to alter the maximum stable slope angle.
2. If implementing a custom thermal simulation, modify the logic inside `thermalErosion` in `src/terrain/terrain-erosion-rules.ts`.

### Changing Erosion Application Timing
1. Set `this.afterGenerate = true` in `TerrainErosionBehaviour` to trigger erosion after terrain generation.
2. Set `this.onGrow = true` in `TerrainErosionBehaviour` to trigger erosion on chunk growth.

## Contracts & pitfalls
- The `ruleWeight` function relies on `ground.grid.heightAt(x, z)` returning a defined value; otherwise, it returns 0.
- The `band` function uses `smoothstep` which assumes the range $[a, b]$ is valid; if $b \le a$, it defaults to a hard step function.
- `erodeByRules` assumes that if `others` chunks exist, the boundary fading logic (`toOthers`) correctly identifies the nearest boundary distance.
- `TerrainErosionBehaviour.apply` relies on the presence of an associated `TerrainBehaviour` (`t`) to execute the simulation.
- The thermal erosion calculation uses a fixed neighbor set (`near`) and assumes grid coordinates map correctly to height arrays.

## Configuration
No configuration.
