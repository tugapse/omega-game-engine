# Terrain Biomes (`src/terrain/terrain-biomes.ts`)

This file defines the structures and logic for determining terrain biomes based on height noise, including how biome weights are calculated and how biome overrides affect the final biome distribution.

## Look here to
- How do I define a new biome type and its growth rules?
- Where is the default set of biomes defined for terrain generation?
- How should I modify the blending or spread of biomes when applying chunk overrides?
- What is the process for converting biome weights into shader-readable layer masks?
- How is the height noise value converted into a biome selection value (0 to 1)?

## Not here
- The implementation of the underlying noise function: found in [./terrain-noise.md](/src/terrain/terrain-noise.md).
- The structure for terrain behavior that reads biome data: defined in [BiomeCoverSource](/src/terrain/terrain-biomes.ts#BiomeCoverSource).
- The specific logic for how chunks join or are tested: mentioned as being tested in Node, but not implemented here.

## How it works
### Generating Biome Field
1. `biomeField` is called with `BiomeOptions` and a `seed` to create a `BiomeField`.
2. The `add` method calculates the height noise contribution: `o.offset + softNoise(noise, px, pz, o.scale) * o.height`.
3. The `weights` method first calls `biomeWeightsFromBase` using `baseValue` (which reads `softNoise` and clamps the result to 0-1) to get initial biome weights.
4. It then calls `applyBiomeOverrides` to modify these weights based on any provided `BiomeOverride` structures.

### Calculating Biome Weights from Base Value
1. `biomeWeightsFromBase` takes the base height value (0 to 1) and the `BiomeOptions`.
2. It iterates through the defined biomes, calculating a weight for each based on the `upTo` value and the `blend` factor using `smoothstep`.
3. The weight for the current biome is determined by the previous biome's influence (`below`) minus the current biome's influence (`above`).

### Applying Chunk Biome Overrides
1. `applyBiomeOverrides` checks if any `BiomeOverride` structures exist.
2. For each override, it calculates the distance (`d`) from the query point $(x, z)$ to the override's box.
3. A reach factor (`r`) is calculated using `smoothstep` based on the `spread`.
4. The weights are then adjusted: `weights[k] = weights[k] * (1 - strongest) + strongest * (reach[k] / sum)`.

### Reading Biome Options from Save Data
1. `readBiomeOptions` attempts to parse a JSON object (`j`) into a `BiomeOptions` structure.
2. It uses `defaultBiomes()` as a fallback if the input is invalid.
3. It iterates over the `biomes` array in the input, using `makeBiome` to construct `TerrainBiome` instances, applying fallbacks for missing or invalid numerical/array data.

## Changing it
### Adjusting Default Biome Ranges
1. Modify the `biomes` array within the `defaultBiomes()` function.
2. Update the `upTo` values for the existing biomes to change the height thresholds.
3. Adjust `trees` and `grass` values in the `makeBiome` calls to change growth rates for those ranges.

### Changing Biome Blending Behavior
1. Modify the `blend` value within `defaultBiomes()` to change the width of the transition zones between biomes.
2. If the transition logic needs to change, modify the `smoothstep` helper function.

### Implementing a New Biome Override Logic
1. Define a new `BiomeOverride` structure if necessary, or use the existing one.
2. Modify `applyBiomeOverrides` to incorporate the new calculation logic for distance or influence.
3. Ensure the new logic interacts correctly with the existing `strongest` and `sum` calculations.

## Contracts & pitfalls
- `TerrainBiome.upTo`: The last biome must have `upTo: 1` for the system to correctly cover the entire height range.
- `MAX_BIOMES`: The system is hardcoded to support up to 4 biomes based on `MAX_BIOMES` and the size of the output arrays.
- `biomeWeightsFromBase`: The sum of weights in the output array is not guaranteed to be 1 after `applyBiomeOverrides` unless the overrides are perfectly balanced; the logic normalizes by `sum`.
- `readBiomeOptions`: Input data must conform to expected types (e.g., `biomes` must be an array, `upTo` must be a finite number) or defaults will be used.

## Configuration
No configuration.
