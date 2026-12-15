# Terrain Rules Logic (`src/terrain/terrain-rules.ts`)

This file defines the structure for terrain layers, provides default layer configurations, and implements the core mathematical functions (noise generation, blending, and weight calculation) used to determine which terrain layer should be placed at any given world coordinate.

## Look here to
- How to define or modify the default set of terrain layers used for landscape generation.
- Where to find the mathematical functions (`noise3D`, `ruleNoise`) used to influence terrain placement rules.
- How to calculate the placement weight (`terrainAutoWeights`) for a specific point based on height and slope.
- How to serialize `TerrainLayer` properties into uniform arrays for shader consumption (`packLayerUniforms`).

## Not here
- The definition of `GroundKind` textures, which is imported from [terrain/terrain-textures.md](/src/terrain/terrain-textures.md).
- The constant `MAX_TERRAIN_LAYERS`, which is imported from [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The logic for applying the final placement rules, which is assumed to happen in the shader (`terrain.frag`).

## How it works
### Default Layer Setup Flow
1. `defaultLayers()` is called to retrieve the standard set of terrain layers.
2. Each layer is created using `makeLayer()`, which applies defaults and allows overrides.
3. The resulting array of `TerrainLayer` objects is returned, ordered from base to top.

### Terrain Weight Calculation Flow
1. `ruleNoise(x, y, z)` is called to generate a shared noise value `n` for the point $(x, y, z)$.
2. `terrainAutoWeights()` iterates through the provided `layers` array.
3. For each layer $i$, a placement factor $c$ is calculated using `band()` functions applied to the layer's height and slope thresholds, incorporating the noise $n$.
4. If biome data is provided, $c$ is further multiplied by an allowed factor derived from `biomes` and `biomeLayers`.
5. The weight for the current layer $i$ is set to $c$ in the output array `out[i]`.
6. For all preceding layers $j < i$, their weights in `out[j]` are reduced by $1 - c$, effectively ensuring that higher layers override lower ones.
7. The final `Float32Array` of weights is returned.

### Shader Uniform Packing Flow
1. `packLayerUniforms()` takes the `layers` array.
2. It initializes four `Float32Array`s: `tiling`, `height`, `slope`, and `tint`, each sized for `MAX_TERRAIN_LAYERS * 4`.
3. It iterates over the layers (up to `MAX_TERRAIN_LAYERS`), setting the respective properties (tiling, height bounds, slope bounds, tint) into the corresponding uniform arrays in 4-element chunks.
4. The object containing these four arrays is returned.

## Changing it
### Modifying Default Terrain Layers
1. Modify the array returned by `defaultLayers()` to change the sequence or properties of the layers.
2. If changing a layer's behavior, ensure the corresponding `GroundKind` in [terrain/terrain-textures.md](/src/terrain/terrain-textures.md) is appropriate.
3. If changing the placement logic, modify the parameters passed to `makeLayer` or the logic inside `terrainAutoWeights`.

### Adjusting Noise Influence on Placement
1. Modify the frequency multipliers (e.g., `0.09` and `0.31`) within `ruleNoise()` to change the scale of the noise influencing terrain placement.
2. Adjust the weighting factors (`0.65` and `0.35`) in `ruleNoise()` to change the relative contribution of the two noise samples.

## Contracts & pitfalls
- The `terrainAutoWeights` function relies on the input `out` array being pre-allocated to `MAX_TERRAIN_LAYERS` if not using the default constructor.
- The logic in `terrainAutoWeights` assumes that layer 0 is the base layer and covers everything initially (`c = 1` for $i=0$).
- The biome interaction logic in `terrainAutoWeights` assumes `biomes` and `biomeLayers` are structured such that `biomeLayers[i * 4 + k]` corresponds to the $k$-th biome's weight for layer $i$.
- The `packLayerUniforms` function assumes that the first `MAX_TERRAIN_LAYERS` layers in the input array are the ones intended for shader use.

## Configuration
No configuration.
