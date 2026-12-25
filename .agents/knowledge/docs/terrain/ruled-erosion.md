# RuledErosion (`src/terrain/ruled-erosion.ts`)

This file defines the parameters and logic for simulating terrain erosion, encompassing both hydraulic (water drop) and thermal (earth sliding) processes based on defined rules.

## Look here to
- How to adjust the influence of slope and height in the erosion weight calculation?
- Where is the default set of erosion parameters (`DEFAULT_EROSION_RULES`) defined?
- How to implement a custom erosion rule set for a specific simulation?
- What are the steps to run the thermal earth sliding simulation (`RuledErosion.thermal`)?
- How to apply erosion only to a specific subset of terrain chunks?
- What controls the blending of eroded heights back into the original terrain data?

## Not here
- The definition of terrain chunk data or grid structure: See `TerrainChunkData` and `TerrainGrid` in `./terrain-data`.
- The implementation of hydraulic erosion itself: Handled by `HydraulicErosion` in `./terrain-erosion`.
- The specific implementation of smoothing functions: See `Smooth` in `../core/smooth.ts`.

## How it works
### Calculating Erosion Weight
1. `RuledErosion.weight` is called for a point $(x, z)$ to determine the erosion weight $w$.
2. The height $h$ and normal $n$ are retrieved from `ground.grid`.
3. An initial weight $w$ is calculated by multiplying `Smooth.band` results based on the slope (derived from $n$) and height $h$, using `rules.slope` and `rules.heights`.
4. If `rules.layers` are specified and `ground.layerWeightsAt` exists, the weight $w$ is further multiplied by the sum of layer weights at $(x, z)$.
5. If `rules.biomes` are specified and `ground.biomeWeightsAt` exists, the weight $w$ is further multiplied by the sum of biome weights at $(x, z)$.
6. The final weight $w$ (0 to 1) is returned.

### Running Full Erosion Simulation
1. `RuledErosion.erode` is called, initializing rules by merging `DEFAULT_EROSION_RULES` with provided `rules`.
2. For each chunk in `chunks`, the erosion weight $w$ is calculated across its vertices using `RuledErosion.weight`.
3. If `r.drops > 0`, `HydraulicErosion.erode` is called for each chunk, using a seeded random generator derived from the rules and chunk coordinates.
4. `RuledErosion.thermal` is called to perform earth sliding simulation across the affected area using `r.thermal` rounds and `r.talus`.
5. The final height for each vertex is calculated by blending: $H_{new} = H_{old} + (H_{new\_eroded} - H_{old}) \times W_{weight}$.
6. The `heightVersion` of all terrain chunks is incremented, and `TerrainBrush.touchAround` is called to update surrounding areas.

### Thermal Erosion Simulation
1. `RuledErosion.thermal` is called with the `grid`, `chunks`, `rounds`, and `talus`.
2. The simulation bounds are calculated based on the minimum/maximum coordinates of the input `chunks`.
3. Initial heights are copied into temporary arrays (`hs`, `has`, `dirty`).
4. The simulation iterates for the specified number of `rounds`, alternating sweep direction (`flip = r % 2 === 1`).
5. In each sweep, for every active vertex, the lowest neighbor is found if the height difference exceeds the maximum stable drop (`max`).
6. If a neighbor is found, height is transferred by half the excess amount, and the vertices are marked as `dirty`.
7. Finally, the modified heights in `hs` are written back to the `grid` using `grid.setVertexHeight` for all `dirty` vertices.

## Changing it
### Modifying Default Erosion Parameters
1. Update the values within `DEFAULT_EROSION_RULES` in `src/terrain/ruled-erosion.ts`.
2. Ensure any dependent systems that read `DEFAULT_EROSION_RULES` are aware of the change.

### Changing Erosion Application Scope
1. Modify the logic within `RuledErosion.erode` to alter how `chunks` are determined (e.g., changing the default to use a specific subset of chunks instead of `grid.all()`).
2. If changing the boundary logic, review the `others` calculation and the `edgeFade` logic in `RuledErosion.erode`.

### Altering Thermal Erosion Stability
1. Change the calculation of `max` within `RuledErosion.thermal` to adjust the maximum allowable slope angle used for earth sliding.
2. If the stability calculation relies on terrain spacing, ensure `grid.settings.resolution` and `grid.settings.size` are correctly used in the bound calculation.

## Contracts & pitfalls
- The `weight` function assumes that if `ground.layerWeightsAt` or `ground.biomeWeightsAt` are present, they return valid data structures matching the expected array sizes.
- The `erode` function relies on `TerrainChunkData.heights` and `TerrainChunkData.weights` being correctly sized arrays corresponding to the grid resolution ($n_1 \times n_1$).
- The thermal simulation (`RuledErosion.thermal`) relies on the `grid` having a valid `setVertexHeight` method that correctly updates the underlying terrain data structure.
- The blending step in `RuledErosion.erode` assumes that shared vertices have identical weights across all involved chunks, which is enforced by the weight calculation logic.

## Configuration
No configuration.
