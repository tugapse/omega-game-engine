# Biomes (`src/terrain/terrain-biomes.ts`)

This file defines the data structures and logic for determining terrain biomes based on height noise, including methods for generating default configurations, applying local overrides, and packing biome rules for rendering.

## Look here to
- How to define a new standard biome type and its height threshold (`upTo`)
- Where to find the default biome configuration settings (`Biomes.defaults()`)
- How to calculate the noise-derived biome weights based on height (`Biomes.weightsFromBase`)
- How to apply localized biome overrides to the noise-derived weights (`Biomes.applyOverrides`)
- How to convert biome layer inclusion rules into a shader-consumable packed array (`Biomes.packLayers`)
- How to create a functional terrain field that calculates both height and biome weights (`Biomes.field`)

## Not here
- The underlying 2D noise generation mechanism (`Noise2D` from `./terrain-noise`).
- The specific implementation of smooth interpolation used for blending (`Smooth` from `../core/smooth`).
- The definition of how plant density is retrieved from a terrain source (`BiomeCoverSource` interface).

## How it works
### Generating Noise Height
1. Call `Biomes.softNoise(noise, x, z, size, shift)` to generate a smooth, un-clamped fractal noise value.
2. Call `Biomes.baseValue(noise, x, z, scale)` to normalize the noise output to a height value clamped between 0 and 1.

### Calculating Noise Biome Weights
1. Call `Biomes.weightsFromBase(o, base)`: Initialize weights to zero, iterate through defined biomes, and use `Smooth.edge` to calculate the influence of each biome based on the `base` height against the biome's `upTo` threshold, accumulating weights.
2. Call `Biomes.applyOverrides(weights, x, z, overrides, o.spread)`: If overrides exist, calculate the influence radius (`r`) of each override using distance checks against the point `(x, z)`. The final weight is a blend between the noise weight and the override weight, weighted by the strongest override influence.

### Creating a BiomeField Instance
1. Call `Biomes.field(o, seed, overrides)`: Initializes a `Noise2D` generator using a derived seed.
2. The returned `BiomeField` instance uses `Biomes.softNoise` and `Biomes.baseValue` for the `add` method (height calculation).
3. The `weights` method first calls `Biomes.weightsFromBase` and then passes the result to `Biomes.applyOverrides`.

### Reading Configuration from Data
1. Call `Biomes.read(j)`: Checks if input `j` is an object. It defaults to `Biomes.defaults()` if data is missing. It iterates through the input `biomes` array, using `Biomes.make` to construct `TerrainBiome` objects, applying type checks and fallbacks for numeric and array fields.

## Changing it
### Adjusting Default Biome Ranges
1. Modify the `biomes` array within `Biomes.defaults()`.
2. Adjust the `upTo` value for each biome to change the height threshold where that biome begins or ends.
3. Optionally, modify the `trees` or `grass` values in the `make` call for the desired biome.

### Implementing a New Biome Override Logic
1. Define the new biome type and its properties in the `TerrainBiome` interface if necessary (though this file primarily uses the interface).
2. Modify `Biomes.applyOverrides` to incorporate a new calculation or weighting scheme when processing `BiomeOverride` inputs.
3. Ensure the `BiomeOverride` structure (`x0`, `z0`, `x1`, `z1`, `biome`) is correctly populated when calling `Biomes.field`.

## Contracts & pitfalls
- `Biomes.softNoise` returns a value that is never clamped; this value is used in `Biomes.baseValue` which *does* clamp the result to [0, 1].
- `Biomes.weightsFromBase` relies on `Smooth.edge` to handle blending; if `Smooth.edge` behaves unexpectedly, biome transitions will be incorrect.
- `Biomes.applyOverrides` assumes that the `spread` parameter dictates the fade distance; if `spread` is 0, the fade is instantaneous.
- `Biomes.read` handles missing or invalid data by falling back to `Biomes.defaults()`, but complex data structures might require manual validation outside this function.

## Configuration
No configuration.
