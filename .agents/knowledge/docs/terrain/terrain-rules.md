# TerrainRules (`src/terrain/terrain-rules.ts`)

This file defines the structure and logic for determining terrain layers based on height, slope, and noise, providing both runtime calculation methods and data structures for shader uniform packing.

## Look here to
- How do I define the default set of terrain layers (e.g., grass, dirt, snow)?
- Where is the logic to calculate the weight of each terrain layer at a specific world point?
- How are the terrain layer properties prepared to be passed to a shader uniform?
- What are the default values used when creating a new `TerrainLayer` instance?

## Not here
- The definition of `GroundKind` textures: found in [terrain/terrain-textures.md](/src/terrain/terrain-textures.md).
- The constant `MAX_TERRAIN_LAYERS`: found in [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The implementation of the `Smooth.step` function: found in [core/smooth.md](/src/core/smooth.md).

## How it works
### Calculating Terrain Weights
1. Initialize the output array `out` to zeros.
2. Iterate through the provided `layers` array up to `MAX_TERRAIN_LAYERS`.
3. For the first layer (`i === 0`), the initial weight `c` is 1.
4. For subsequent layers, if `l.auto` is false, the weight `c` is 0. Otherwise, `c` is calculated by multiplying two `TerrainLayers.band` results: one based on height (`height + n * l.noise`) and one based on slope (`slope + n * l.noise * 0.5`).
5. If biome data is provided, `c` is further multiplied by the minimum of the allowed biome weight and 1.
6. For all layers preceding the current layer (`j < i`), the weight in `out[j]` is multiplied by `1 - c`.
7. The current layer's weight is set: `out[i] = c`.
8. The final array `out` containing all layer weights is returned.

### Packing Shader Uniforms
1. Initialize four `Float32Array`s: `tiling`, `height`, `slope`, and `tint`, each sized for `MAX_TERRAIN_LAYERS * 4`.
2. Iterate through the first `MAX_TERRAIN_LAYERS` of the input `layers`.
3. Populate the arrays using `set()`: `tiling` stores `[tiling, normalStrength, roughness, auto ? 1 : 0]`, `height` stores `[height[0], height[1], heightBlend, noise]`, `slope` stores `[slope[0], slope[1], slopeBlend, 0]`, and `tint` stores `[tint[0], tint[1], tint[2], 1]`.
4. The object containing these four arrays is returned.

## Changing it
### Modifying Default Terrain Layers
1. Modify the `TerrainLayers.defaults()` method to change the base array of `TerrainLayer` objects.
2. Adjust the parameters passed to `TerrainLayers.make()` for each layer (e.g., change `tiling` or `slope` ranges).

### Adjusting Layer Placement Logic
1. Modify the `TerrainLayers.autoWeights` method.
2. Change the calculation of `c` inside the loop to alter how height or slope influence placement.
3. If biome interaction needs modification, adjust the logic within the `if (i > 0 && biomes && biomeLayers)` block.

## Contracts & pitfalls
- The `out` array in `TerrainLayers.autoWeights` must be pre-allocated to `MAX_TERRAIN_LAYERS` if not using the default constructor.
- The sequential nature of weight calculation in `TerrainLayers.autoWeights` means that the weight of layer $i$ directly affects the remaining weight available for layers $j < i$ via the `out[j] *= 1 - c` step.
- The `TerrainLayers.band` function relies on `Smooth.step` from [core/smooth.md](/src/core/smooth.md) and assumes a minimum blend width of 0.0001.
- The `packUniforms` method assumes that the input `layers` array has at least `MAX_TERRAIN_LAYERS` elements or that slicing handles the boundary correctly.

## Configuration
No configuration.
