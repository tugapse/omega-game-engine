# Terrain Scatter (`src/terrain/terrain-scatter.ts`)

This file is responsible for procedurally determining and scattering instances of plant species across a terrain chunk based on terrain features like layer coverage, height, slope, and noise patterns.

## Look here to
- How to adjust the density or cell size when scattering plants across a chunk.
- Where to modify the criteria for a specific plant species (e.g., required layers, height range).
- How to influence the scattering based on proximity to water or shorelines.
- How to change the influence of the 'woods' noise pattern on plant placement.
- Where to find the default configuration for plant scattering.

## Not here
- The definition of the terrain grid structure itself: ([TerrainGrid](/manifest/terrain/terrain-data.md)).
- The specific data for a single chunk: ([TerrainChunkData](/manifest/terrain/terrain-data.md)).
- The implementation of noise generation: ([Noise2D](/manifest/terrain/terrain-noise.md)).

## How it works
### Generating Plant Instances
1. The function `scatter` initializes options by merging `DEFAULT_SCATTER` with any provided `options`.
2. A seeded random number generator is created using `seededRandom` based on the chunk's coordinates and the provided seed.
3. The code iterates over a jittered grid defined by `cells` (derived from `c.size / o.cell`).
4. For each grid point $(x, z)$, it checks for holes using `c.holeAtLocal` and checks water level constraints using `o.water` and `o.shore`.
5. Terrain properties (height $h$, slope) are retrieved using `c.heightAtLocal` and `grid.normalAt`.
6. Layer coverage is calculated by calling the provided `cover(x, z, weights)` function.
7. For each species, a fit score is calculated using `speciesFit`, which incorporates layer coverage, height smoothing (using `smoothstep`), and slope checks. The fit is adjusted based on whether the terrain is "painted in" or "painted out" relative to existing plants (`c.plantsAtLocal`).
8. The total weighted fit (`total`) is calculated across all species. If `total <= 0`, the point is skipped.
9. A wood factor (`wild` and `wood`) is determined using `o.woods` and the `Noise2D` instance, which modifies placement probability based on the woods noise.
10. A random check (`r0 >= best * wood * o.density * 1.6`) determines if a plant should be placed at this location.
11. If placement occurs, the species index ($k$) is selected probabilistically based on the weighted fit scores (`fits[k] * (s.weight ?? 1)`).
12. A `ScatterItem` is created, calculating its scale based on the species fit score and random variation, and added to the results array.

## Changing it
### Adjusting Species Growth Requirements
1. Modify the `layers` array within a `ScatterSpecies` definition to change which terrain layers a species requires.
2. Adjust `heights` or `fade` in `ScatterSpecies` to change the required height range for a species.
3. Modify `maxSlope` in `ScatterSpecies` to change the maximum steepness a species can tolerate.
4. Ensure that if `o.fill` is set to `false` in `ScatterOptions`, the logic correctly relies on `c.plantsAtLocal` for placement decisions.

### Modifying Scattering Density and Spacing
1. Change the `density` value in `DEFAULT_SCATTER` or via `options` to control the overall probability of placement.
2. Change the `cell` value in `DEFAULT_SCATTER` or via `options` to control the spacing between candidate points.

## Contracts & pitfalls
- The `cover` function passed to `scatter` must correctly return a `Float32Array` of layer coverage values corresponding to the indices used in `ScatterSpecies.layers`.
- The `speciesFit` calculation relies on `smoothstep` correctly interpolating values between 0 and 1; inputs outside the expected range will be clamped by `smoothstep`.
- The selection of the species in `scatter` is probabilistic, weighted by `fits[k] * (s.weight ?? 1)`; changes to weights or fits will alter the distribution of species placement.
- The calculation of scale in `ScatterItem` uses `Math.min(fits[k] * 1.4, 1)`, meaning the scale adjustment is capped by the fit score.

## Configuration
No configuration.
