# TerrainScatter (`src/terrain/terrain-scatter.ts`)

This file handles the procedural scattering of plant species across a terrain chunk by determining suitable locations based on terrain features, noise patterns, and species criteria.

## Look here to
- How to adjust the density or cell size for plant placement in `TerrainScatter.place`.
- Where to modify the criteria for a specific plant species in `ScatterSpecies`.
- How to influence plant placement based on terrain height or slope using `TerrainScatter.fit`.
- What the default scattering parameters are (`DEFAULT_SCATTER`).
- How to provide custom logic for calculating terrain layer coverage (`LayerCover`).

## Not here
- The definition of a single placed plant instance (`ScatterItem`) is defined here, but its usage is external.
- The implementation details of noise generation are in `terrain-noise.ts` (referenced by `Noise2D`).
- The specific logic for terrain data retrieval (height, normal) resides in `TerrainChunkData` methods.

## How it works
### Generating Plant Scatter
1. The `TerrainScatter.place` function initializes options by merging `DEFAULT_SCATTER` with provided `options`.
2. A `SeededRandom` instance is created using a seed derived from the input `options.seed` and chunk coordinates (`c.cx`, `c.cz`).
3. The process iterates over a jittered grid defined by `cells` (derived from `c.size / o.cell`).
4. For each grid point (x, z), checks are performed: if the chunk has a hole (`c.holeAtLocal`) or if the height is below the water level plus shore buffer (`o.water`), the point is skipped.
5. Terrain properties (height `h`, slope) and layer coverage (`weights`) are calculated for the point.
6. The `fit` score is calculated for every species, considering `o.fill` (whether to use layer coverage or painted data).
7. A total suitability score (`total`) is calculated for all species. If `total <= 0`, the point is skipped.
8. A random factor (`wild`) is determined based on the `woods` noise and `o.open` setting.
9. The final placement probability is checked against the density and suitability (`r0 >= best * wood * o.density * 1.6`).
10. If placement occurs, the species index (`k`) is chosen probabilistically based on the weighted `fits` array.
11. A `ScatterItem` is created, calculating its scale based on the species fit score, and added to the results.

## Changing it
### Adjusting placement density and grid size
1. Modify the `density` or `cell` values within `DEFAULT_SCATTER` or pass them in `options` to `TerrainScatter.place`.
2. If you need to change the default seed, update `DEFAULT_SCATTER.seed`.

### Modifying species growth criteria
1. Update the `layers`, `heights`, `maxSlope`, or `weight` properties of a `ScatterSpecies` object passed to `TerrainScatter.place`.
2. If you need to change how height fades, modify the `fade` property on the species definition.

### Changing the influence of painted trees
1. Modify the logic within the `fits[k]` calculation inside `TerrainScatter.place` to alter how `painted` data interacts with the base `fit` score when `o.fill` is false.

## Contracts & pitfalls
- The `fit` calculation relies on `Smooth.step` behavior; changes to `Smooth.step` in `core/smooth.ts` will affect all fit scores.
- The random number generation in `TerrainScatter.place` is deterministic based on `seed`, `c.cx`, and `c.cz`. Changing the seed or chunk coordinates will yield different results.
- The calculation of slope uses `Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI`, assuming the normal vector `n` is correctly provided by `grid.normalAt`.
- The `LayerCover` function must correctly return a `Float32Array` of the required size for the subsequent calculations.

## Configuration
No configuration.
