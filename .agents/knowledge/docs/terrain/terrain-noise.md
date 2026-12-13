# Terrain Noise Generation (`src/terrain/terrain-noise.ts`)

This file provides functions and classes for generating procedural terrain relief using seeded 2D gradient noise and fractal summation, allowing for heightmaps and biome weight calculations.

## Look here to
- How to generate a terrain height function based on noise parameters (e.g., `scale`, `octaves`).
- Where to apply warping or island effects to the generated relief.
- How to generate the final height values for every chunk in a `TerrainGrid`.
- What parameters control the visual characteristics of the relief, such as `ridges` or `sharpness`.

## Not here
- The definition of a `TerrainGrid` structure: see [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The specific logic for biome calculation: see [terrain/terrain-biomes.md](/src/terrain/terrain-biomes.md).
- The structure of a heightmap image: see [terrain/terrain-heightmap.md](/src/terrain/terrain-heightmap.md).

## How it works
### Generating Noise
1. `seededRandom(seed)` initializes a deterministic random number generator based on an input `seed`.
2. `Noise2D` constructor uses `seededRandom` to initialize permutation tables (`perm`, `gx`, `gz`) for Perlin-style gradient noise.
3. `Noise2D.get(x, z, period)` calculates the noise value at coordinates $(x, z)$, applying wrapping based on `period`.

### Calculating Relief Height
1. `relief(noise, x, z, o)` iterates `o.octaves` times, summing contributions from noise samples at increasing frequencies (`freq *= 2`) and decreasing amplitudes (`amp *= o.persistence`).
2. The raw sum is normalized and transformed using `o.sharpness` to produce a value $t \in [0, 1]$.
3. The final height is calculated as $o.base + (t - 0.5) \times o.amplitude$.

### Generating Field Functions
1. `reliefField(options, area, image, overrides)` sets up the terrain generation context, initializing noise generators and determining the area bounds.
2. It calculates the `height` function:
    a. It first calls `warped(x, z, p)` to potentially offset $(x, z)$ using fractal noise if `s.warp > 0`.
    b. It samples the height: either from an input `image` (if provided) or by calling `relief(noise, p[0], p[1], s)`.
    c. If biomes are present, the height is augmented by `biomes.add(p[0], p[1])`.
    d. If `s.island > 0`, a falloff factor is applied based on distance from the area center $(cx, cz)$.
3. It calculates the `weights` function if biomes are present, calling `biomes.weights(q[0], q[1], x, z, out)`.
4. The resulting `ReliefFunctions` object containing `height` and `biomes` is returned.

### Generating Grid Data
1. `heightField(options, area, image, overrides)` is a wrapper that calls `reliefField` and returns only the `height` function.
2. `generateFrom(grid, height)` iterates over every chunk in the `TerrainGrid`, calculates the height using the provided `height` function at each grid point, and updates `c.heights` and increments `c.heightVersion`.
3. `generateRelief(grid, options)` calls `generateFrom` using the `heightField` derived from the provided `ReliefFieldOptions`, using the `gridArea(grid)` to define the area.

## Changing it
### Adjusting Noise Parameters
1. Modify the `ReliefOptions` object passed to `relief` or `reliefField` to change `scale`, `octaves`, `persistence`, or `amplitude`.
2. If changing `scale`, ensure the `area` passed to `reliefField` is consistent with the new scale if using an image source.

### Implementing Warping or Island Effects
1. To enable warping, set `warp` in `ReliefFieldOptions` to a non-zero value and provide a `seed` for the warp noise generators (`warpX`, `warpZ`).
2. To enable island effects, set `island` in `ReliefFieldOptions` to a non-zero value.
3. If using an image source, ensure the `area` parameter in `reliefField` correctly bounds the image coordinates.

### Generating Terrain from a Custom Height Function
1. Define a function matching the signature `(x: number, z: number) => number`.
2. Pass this function to `generateFrom(grid, customHeightFunction)` to populate the `TerrainGrid`.

## Contracts & pitfalls
- The `Noise2D` class relies on the input `seed` to deterministically generate its permutation tables; changing the seed changes the entire terrain structure.
- When using `reliefField`, if `image` is provided, the height calculation uses bilinear interpolation based on `image.data` and the `area` bounds.
- The `island` effect calculation depends on the distance from the area center $(cx, cz)$ and the noise value at $(x \times 0.012 + 40, z \times 0.012 - 40)$.
- `generateFrom` increments `c.heightVersion` for every chunk processed, which is relied upon by other systems for caching/invalidation.

## Configuration
No configuration.
