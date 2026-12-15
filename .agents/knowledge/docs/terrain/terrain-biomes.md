# Terrain Biomes (`src/terrain/terrain-biomes.ts`)

This file defines the structures and logic for determining terrain biomes based on height noise, including methods for generating default biomes, applying local overrides, and calculating plant density factors.

## Look here to
- How do I adjust the default biome settings (scale, height, blend) for a new world generation?
- Where is the logic to blend biome influence between adjacent chunks?
- How can I inject custom biome data for specific areas within a chunk (BiomeOverride)?
- What is the process for converting biome layer rules into shader-readable packed data?
- How is the base height value derived from the noise generator?

## Not here
- The implementation of the underlying 2D noise function is in [./terrain-noise.ts](/src/terrain/terrain-noise.ts).
- The definition of a terrain object capable of providing biome data is in [BiomeCoverSource](/src/terrain/terrain-biomes.ts).

## How it works
### Generating Default Biomes
1. Call `defaultBiomes()` to retrieve a standard `BiomeOptions` object containing predefined biomes.
2. The `makeBiome` helper function is used within `defaultBiomes()` to construct individual `TerrainBiome` instances, setting default values like `trees: 1` and `grass: 1`.

### Calculating Base Height Value
1. Call `baseValue(noise, x, z, scale)` to get a normalized height value (0 to 1) at coordinates (x, z).
2. This relies on `softNoise(noise, x, z, scale)` which calculates a smooth fractal noise value using three octaves.
3. The result of `softNoise` is shifted and clamped to produce the final height value.

### Calculating Noise-Derived Biome Weights
1. Call `biomeWeightsFromBase(o, base)` using the height value.
2. This iterates through the defined biomes, using `smoothstep` to calculate how much the base height falls within the blending range (`upTo ± blend/2`) of each biome.
3. The resulting weights are stored in the output `Float32Array`.

### Applying Local Biome Overrides
1. Call `applyBiomeOverrides(weights, x, z, overrides, spread)` starting with the noise-derived weights.
2. For each `BiomeOverride`, the distance `d` from the point (x, z) to the override area is calculated.
3. A reach factor `r` is determined using `smoothstep` based on the `spread`.
4. The final weight is a weighted blend between the original weight and the influence of the strongest override found.

### Creating a BiomeField Instance
1. Call `biomeField(o, seed, overrides)` to instantiate the field.
2. The returned object implements `BiomeField`, where `add` calculates the height offset using `softNoise` and `weights` calls `biomeWeightsFromBase` followed by `applyBiomeOverrides`.

## Changing it
### Adjusting Default Biome Profiles
1. Modify the `biomes` array within the `defaultBiomes()` function to change the height thresholds (`upTo`), growth rates (`trees`, `grass`), or colors of the standard biomes.
2. If you need a new biome, use `makeBiome` to define its properties and insert it into the `biomes` array in `defaultBiomes()`.

### Implementing Custom Biome Generation Logic
1. Create a class or object that implements the `BiomeField` interface.
2. Implement the `add(px, pz)` method to define height modification logic.
3. Implement the `weights(px, pz, x, z, out)` method to define biome weighting logic, potentially calling `biomeWeightsFromBase` or custom logic.

### Parsing Custom Biome Data from Files
1. Modify `readBiomeOptions(j)` to handle new fields in the input data structure `j`.
2. Ensure that any new fields are correctly mapped to the `BiomeOptions` interface and that default values are applied using the `num` helper function.

## Contracts & pitfalls
- `TerrainBiome.upTo` must be between 0 and 1; the last biome must have `upTo: 1` to cover the highest terrain.
- `biomeWeightsFromBase` relies on `smoothstep` correctly interpolating between biome boundaries; altering `blend` or `upTo` requires careful testing of the resulting weight distribution.
- `applyBiomeOverrides` assumes that if `strongest <= 0`, no overrides are applied, which is true only if `spread` is zero or if no overrides fall within the calculated reach.
- `packBiomeLayers` assumes a maximum of 8 layers are relevant for packing; if more layers are needed, the output array size must be increased.

## Configuration
No configuration.
