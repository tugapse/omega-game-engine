# Terrain Rules (`src/terrain/terrain-rules.ts`)

This file defines the structure for terrain layers, provides default layer configurations, and implements the mathematical functions required to calculate terrain layer weights based on height, slope, and noise, mirroring logic from `terrain.frag`.

## Look here to
- Define or modify the default set of terrain layers (e.g., changing 'Relva' or 'Neve' properties).
- Implement custom logic for how terrain layers are weighted based on height or slope.
- Adjust the noise function parameters (`noise3D` or `ruleNoise`) used in terrain placement.
- Understand how layer weights are calculated considering biome influence in `terrainAutoWeights`.
- Change the default values used when creating a new `TerrainLayer` via `makeLayer`.

## Not here
- The actual rendering or application of the calculated terrain weights: this is handled by the shader logic referenced in `terrain.frag`.
- The definition of `GroundKind`: this is imported from `./terrain-textures`.
- The maximum number of layers: this is defined by `MAX_TERRAIN_LAYERS` imported from `./terrain-data`.

## How it works
### Creating a default terrain configuration
1. `defaultLayers()` is called to generate an array of `TerrainLayer` objects.
2. `makeLayer` is used for each layer, applying specific overrides (e.g., `tiling: 5` for 'Relva') to the default parameters.
3. The resulting array is returned, containing layers like 'Relva', 'Terra', 'Rocha', and 'Neve'.

### Calculating terrain layer weights (`terrainAutoWeights`)
1. The function iterates through the provided `layers` array up to `MAX_TERRAIN_LAYERS`.
2. For each layer `i`, a weight `c` is calculated based on height and slope criteria using `band` functions, modulated by the layer's `noise` value.
3. If `i > 0` and biome data is provided, `c` is further multiplied by a factor derived from `biomes` and `biomeLayers`.
4. The weight `c` is then applied to the output array: all preceding layers' weights (`out[j]` where $j < i$) are reduced by $1 - c$, and the current layer's weight (`out[i]`) is set to $c$.

### Packing layer uniforms (`packLayerUniforms`)
1. This function takes the `layers` array and initializes four `Float32Array` buffers: `tiling`, `height`, `slope`, and `tint`.
2. It iterates through the layers (up to `MAX_TERRAIN_LAYERS`), packing layer properties (e.g., `tiling`, `height[0]`, `slope[1]`, `tint[2]`) into the corresponding uniform arrays at indices $i \times 4$.

## Changing it
### Adjusting the default layer set
1. Modify the array returned by `defaultLayers()` to change the order or composition of layers.
2. If changing a layer's properties, use `makeLayer` with an object containing the desired overrides (e.g., changing `tiling` or `slope`).

### Modifying noise influence on layer placement
1. Change the `noise` value in the `makeLayer` call for a specific layer.
2. Alternatively, modify the scaling factors within `ruleNoise` (e.g., changing $0.09$ or $0.31$ multipliers) to alter the base noise pattern used for placement checks.

## Contracts & pitfalls
- The weights calculated by `terrainAutoWeights` are designed to sum to 1 across all active layers, but this relies on the correct implementation of the preceding layer's weight reduction ($1-c$).
- The `band` function uses a minimum blend of $0.0001$ to prevent division by zero when calculating smoothstep boundaries.
- `terrainAutoWeights` relies on `biomes` and `biomeLayers` having compatible lengths and structures if biome filtering is active.
- `packLayerUniforms` assumes the input `layers` array has at least `MAX_TERRAIN_LAYERS` slots available for packing, though it only processes up to the array length.

## Configuration
No configuration.
