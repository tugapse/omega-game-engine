# TerrainRelief (`src/terrain/terrain-noise.ts`)

This file is responsible for generating deterministic, seeded 2D gradient noise and calculating complex terrain relief shapes using fractal summation, optionally incorporating warping, island effects, or external heightmaps.

## Look here to
- change the fractal summation parameters like `octaves` or `persistence` in `ReliefOptions`
- implement a custom height calculation using an external `Heightmap` instead of noise
- modify how the terrain is applied to chunks using `TerrainRelief.generateFrom`
- adjust the noise generation parameters like `scale` or `amplitude` for the overall relief shape
- alter the biome influence on height by modifying how `biomes.add` is used in `TerrainRelief.field`

## Not here
- The implementation details of the base 2D gradient noise generation: `Noise2D` class.
- The definition of terrain chunks and their structure: `TerrainGrid` ([./terrain-data.md](/src/terrain/terrain-data.md)).
- The specific logic for biome weight calculation: `Biomes.field` ([./terrain-biomes.md](/src/terrain/terrain-biomes.md)).
- The implementation of smooth step functions: `Smooth` ([../core/smooth.ts](/src/core/smooth.ts)).

## How it works
### Generating Noise
1. An instance of `Noise2D` is created using a `seed` to initialize permutation tables and gradient vectors.
2. The `get(x, z, period)` method calculates the noise value by sampling four surrounding grid points, interpolating using cubic functions (`u` and `v`), and combining the results.

### Calculating Relief Field
1. `TerrainRelief.field` is called, which initializes default options (`DEFAULT_RELIEF_FIELD`) and merges them with provided `options`.
2. If `options.biomes` are present, `Biomes.field` is called to generate biome weights.
3. Two `Noise2D` instances (`warpX` and `warpZ`) are created using derived seeds to generate warp vectors.
4. The bounding box (`area`) and scaling factors are determined.
5. The `height` function is constructed:
    a. It first calls `warped(x, z, p)` to calculate warped coordinates using `fractal` noise.
    b. It determines the height `h` by calling `sample` (if an `image` is provided) or `TerrainRelief.at` (if using noise).
    c. If biomes exist, `h` is augmented by `biomes.add(p[0], p[1])`.
    d. If `island` effect is active, a falloff factor (`edge`) is calculated using `Smooth.step` and the noise, and `h` is adjusted towards the `floor` height.
6. The resulting object containing the `height` function and `biomes` weight function is returned.

### Generating Terrain Data
1. `TerrainRelief.generate` calls `TerrainRelief.heightField` to get the height function based on `options`.
2. `TerrainRelief.generateFrom` iterates over every chunk in the `TerrainGrid`.
3. For each chunk, it iterates over its resolution points, calling the provided `height` function with world coordinates (`c.originX + i * sp`, `c.originZ + j * sp`) to populate `c.heights`.

## Changing it
### Adjusting Fractal Noise Characteristics
1. Modify the `octaves`, `persistence`, `amplitude`, or `scale` within `ReliefOptions` or `DEFAULT_RELIEF`.
2. If changing `scale`, ensure that any dependent systems relying on `ReliefArea` or `DEFAULT_RELIEF_FIELD` are updated to reflect the new spatial dimensions.

### Enabling or Disabling Warping/Island Effects
1. Set `warp` or `island` in `ReliefFieldOptions` to a non-zero value.
2. If enabling warping, ensure the `Noise2D` instances for `warpX` and `warpZ` are initialized with appropriate seeds relative to the main seed in `TerrainRelief.field`.

### Using an External Heightmap
1. Pass a `Heightmap` instance to `TerrainRelief.heightField` as the `image` argument.
2. Ensure the `Heightmap` data structure is compatible with the sampling logic inside the `sample` function within `TerrainRelief.field`.

## Contracts & pitfalls
- The `Noise2D` constructor relies on `SeededRandom.create` to establish deterministic state; changing the seed fundamentally changes the terrain.
- The `TerrainRelief.at` calculation uses a specific formula involving `0.8` and `0.5` scaling factors which define the final height range relative to `amplitude` and `base`.
- The `island` effect relies on `Smooth.step` and the noise value at specific coordinates (`x * 0.012 + 40`, etc.); altering these constants will change the shape of the edge falloff.
- The `TerrainRelief.generateFrom` assumes that `grid.all()` provides all necessary chunks and that `grid.settings.resolution` is consistent for iteration.

## Configuration
No configuration.
