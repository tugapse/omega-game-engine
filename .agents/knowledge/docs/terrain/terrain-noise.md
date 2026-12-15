# Terrain Noise Generation (`src/terrain/terrain-noise.ts`)

This file provides deterministic functions for generating 2D gradient noise and fractal sums of that noise, which are used to create terrain relief and heightmaps.

## Look here to
- How to generate terrain height using fractal noise summation (`relief`).
- How to apply warping or island effects to the terrain relief (`reliefField`).
- Where to find the default parameters for standard terrain relief (`DEFAULT_RELIEF`).
- How to generate a height function that can be written into a `TerrainGrid` (`generateFrom`).
- How to generate the full relief field (height and biomes) for a grid (`generateRelief`).

## Not here
- The definition of `TerrainGrid` structure: see [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The specific biome calculation logic: see [terrain/terrain-biomes.md](/src/terrain/terrain-biomes.md).
- The structure of heightmap data: see [terrain/terrain-heightmap.md](/src/terrain/terrain-heightmap.md).

## How it works
### Generating Base Noise
1. `seededRandom(seed)` creates a deterministic pseudo-random number generator based on the input `seed`.
2. `Noise2D` constructor initializes permutation arrays (`perm`, `gx`, `gz`) using the seeded random generator to ensure deterministic noise patterns.
3. `Noise2D.get(x, z, period)` calculates the noise value at coordinates $(x, z)$ using Perlin-style gradient interpolation, respecting the specified `period` for tiling.

### Calculating Single Relief Value
1. `relief(noise, x, z, o)` iterates `o.octaves` times to sum fractal noise.
2. In each iteration, the noise value `n` is calculated using `noise.get()`.
3. The contribution to the sum is modified by `o.ridges` to control the shape (rolling hills vs. sharp ridges).
4. The final height is normalized, adjusted by `o.sharpness`, and offset by `o.base` and `o.amplitude`.

### Generating Full Relief Field
1. `reliefField(options, area, image, overrides)` initializes parameters, creating `Noise2D` instances for base noise, warp X, and warp Z using derived seeds.
2. It determines the sampling method: either using the provided `image` (sampling from `Heightmap`) or calculating noise via `relief(noise, ...)` if `image` is null.
3. If warping is active (`reach > 0`), the input coordinates $(x, z)$ are transformed using `fractal` noise functions to produce warped coordinates $(p[0], p[1])$.
4. The height $h$ is calculated by sampling the height function at the warped coordinates, potentially adding a biome height offset if `biomes` are present.
5. If `island > 0`, an edge falloff is applied to $h$ based on distance from the area center $(cx, cz)$.
6. The function returns an object containing the `height` function and the `biomes` weight function.

### Writing Relief to Grid
1. `generateRelief(grid, options)` calls `heightField` to get the height function, using `gridArea(grid)` to define the bounds.
2. It then calls `generateFrom(grid, height)` which iterates over every chunk in the `TerrainGrid`.
3. For each chunk, it calculates the height at its origin points using the provided height function and populates `c.heights`.

## Changing it
### Adjusting Noise Characteristics
1. Modify the `ReliefOptions` interface or `DEFAULT_RELIEF` constant to change `scale`, `octaves`, `persistence`, `amplitude`, or `ridges`.
2. If changing `DEFAULT_RELIEF`, ensure that any downstream systems relying on the default values are updated or that the change is documented.

### Enabling Warping or Island Effects
1. Pass a `ReliefFieldOptions` object to `reliefField` and set `warp` or `island` to a non-zero value.
2. If enabling warping, ensure the `Noise2D` instances for `warpX` and `warpZ` are initialized with appropriate seeds relative to the main noise seed, as done in `reliefField`.

### Using a Pre-generated Heightmap Instead of Noise
1. When calling `reliefField`, provide a `Heightmap` object in the `image` parameter instead of relying on noise calculation.
2. The `sample` function within `reliefField` handles reading the height from the `image.data` array based on normalized coordinates within the specified `area`.

## Contracts & pitfalls
- The `Noise2D` implementation relies on the `seededRandom` function producing a uniform distribution for proper noise generation.
- The `relief` function assumes that the input `o` satisfies `Required<ReliefOptions>` to prevent runtime errors during fractal summation.
- When using `reliefField`, if `biomes` are provided, the height calculation $h$ is modified by `biomes.add(p[0], p[1])`, which must be accounted for if the terrain height is expected to be purely noise-derived.
- The island effect calculation uses `smoothstep` which is sensitive to the range of the distance calculation relative to the area size.
- `generateFrom` assumes that the `TerrainGrid` structure is correctly initialized to accommodate the resolution $n$.

## Configuration
No configuration.
