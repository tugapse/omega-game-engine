# Terrain Scatter Logic (`src/terrain/terrain-scatter.ts`)

This file calculates the placement of individual plant instances (ScatterItem) within a terrain chunk based on terrain properties, species suitability, and noise patterns.

## Look here to
- How to adjust the density or cell size when scattering plants in a chunk.
- Where to modify the criteria for a species to be considered suitable for a location.
- How to change the influence of the woods noise on plant placement.
- How to alter the logic that determines which species is chosen at a valid location.
- Where to find the default parameters for plant scattering.

## Not here
- The definition of terrain layers or the data structure of a chunk: see [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The implementation of 2D noise generation: see [terrain/terrain-noise.md](/src/terrain/terrain-noise.md).
- The structure of the terrain grid itself: see [terrain/terrain-data.md](/src/terrain/terrain-data.md).

## How it works
### Scattering one chunk
1. The `scatter` function initializes options by merging `DEFAULT_SCATTER` with provided `options`.
2. It generates a seeded random number generator and a `Noise2D` instance using the chunk's coordinates and seed.
3. It iterates over a jittered grid defined by `cells` derived from `c.size` and `o.cell`.
4. For each grid point, it checks for chunk holes (`c.holeAtLocal`) and water level constraints (`o.water`).
5. It calculates the ground normal and the slope at the point.
6. It calls `cover(x, z, weights)` to determine the layer coverage at that point.
7. It calculates a `painted` value using `c.plantsAtLocal`, which indicates if trees are painted in or out.
8. It iterates through all `species`, calculating `fits[k]` which incorporates layer suitability, height falloff, and slope limits, modified by the `painted` value based on `o.fill`.
9. It determines the `best` fit and the `total` weighted fit across all species.
10. If `total <= 0`, the point is skipped.
11. It calculates the `wild` factor, which is influenced by `o.woods` noise if `o.woods > 0`.
12. It determines the final `wood` factor, which is either `wild` or derived from `paintedFit` if trees are painted in.
13. A random check (`r0 >= best * wood * o.density * 1.6`) determines if a plant is placed at all.
14. If a plant is placed, the specific species `k` is selected based on a weighted random pick derived from `fits` and species weights.
15. A `ScatterItem` is created, calculating its scale based on the species fit and random variation, and added to the results.

### Calculating species fit
1. The `speciesFit` function sums the layer cover weights for all layers specified in `s.layers`.
2. If `s.heights` is defined, the fit is multiplied by a factor derived from `smoothstep` based on the point's height (`h`) relative to the species' height range, using `s.fade` for falloff.
3. If `s.maxSlope` is defined, the fit is multiplied by a factor derived from `smoothstep` based on the slope relative to the maximum allowed slope.
4. The final fit is clamped to a maximum of 1.

## Changing it
### Adjusting density and cell size
1. Modify `o.density` or `o.cell` within the `scatter` function's options or `DEFAULT_SCATTER`.
2. If changing `o.cell`, ensure `c.size` is appropriately scaled if the chunk size definition changes.

### Changing how painted trees influence selection
1. Modify the logic inside the `species.forEach` loop within `scatter`.
2. Specifically, adjust the calculation of `fits[k]` when `painted` is negative or positive to change how the painted value interacts with the base fit.

### Modifying height or slope constraints
1. Adjust the parameters within `s.heights` or `s.maxSlope` in the `ScatterSpecies` interface definition.
2. If changing the fade distance, modify the default value for `s.fade` in `DEFAULT_SCATTER` or the species definition.

## Contracts & pitfalls
- The `LayerCover` function must return a `Float32Array` of length 8, as expected by `speciesFit`.
- The `smoothstep` function relies on the denominator `(b - a)` not being zero; this is handled by the clamping logic in `smoothstep` itself.
- The `scatter` function relies on `c.heightAtLocal` and `grid.normalAt` returning valid data for the coordinates provided.
- The selection logic relies on `total` being greater than 0 to prevent division by zero or infinite loops in the picking mechanism.

## Configuration
No configuration.
