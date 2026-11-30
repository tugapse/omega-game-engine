## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-biomes.ts** | [src/terrain/terrain-biomes.ts](/src/terrain/terrain-biomes.ts) |

This component defines the data structures and logic necessary for determining terrain biomes based on height noise. It manages how different biomes are defined (e.g., `TerrainBiome`), how these definitions are configured (`BiomeOptions`), and how they are calculated across a terrain surface using noise functions. Its primary responsibility is to translate raw height data into a weighted distribution of biome influences.

This code functions as a core data model and calculation service within the terrain generation pipeline. It takes configuration from `BiomeOptions` and uses noise functions, like those imported from `./terrain-noise`, to generate biome weights. These weights can then be modified by specific chunk overrides, fitting into the broader terrain rendering and generation system alongside components like [BiomeCoverSource](/src/terrain/terrain-biomes.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `MAX_BIOMES` | Constant | The maximum number of biomes a terrain can possess (4). |
| `BIOME_MAP_SIZE` | Constant | The size of the biome map texel side (17). |
| `TerrainBiome` | Interface | Defines a single biome, including its name, height range (`upTo`), and growth parameters (`trees`, `grass`). |
| `BiomeOptions` | Interface | Holds the complete configuration for biome generation, including noise scale, height, offset, and the array of `TerrainBiome`s. |
| `makeBiome` | Function | Constructs a `TerrainBiome` object, providing sensible defaults for trees and grass. |
| `defaultBiomes` | Function | Returns a default set of `BiomeOptions` representing lowlands, hills, mountains, and peaks. |
| `softNoise` | Function | Calculates a smooth, fractal noise value by combining three octaves of `Noise2D` output. |
| `baseValue` | Function | Reads the height noise at a point and normalizes it to a 0 to 1 range, which is used to select the base biome. |
| `biomeWeightsFromBase` | Function | Calculates the initial biome weights based on the normalized base height value, using smoothstep functions to blend between biome boundaries. |
| `BiomeOverride` | Interface | Defines a specific area within a chunk that should force a particular biome, including its spatial coordinates. |
| `applyBiomeOverrides` | Function | Modifies the calculated biome weights by applying localized overrides, causing the override biome to fade into its neighbors based on `spread`. |
| `BiomeField` | Interface | Defines the contract for a terrain's biome behavior, requiring methods to add height noise (`add`) and retrieve biome weights (`weights`). |
| `biomeField` | Function | Creates a concrete implementation of `BiomeField` using noise and applying optional chunk overrides. |
| `readBiomeOptions` | Function | Deserializes `BiomeOptions` from a generic JSON-like object, applying defaults where necessary. |
| `cloneBiomeOptions` | Function | Creates a deep copy of a `BiomeOptions` instance, ensuring nested arrays are duplicated. |
| `packBiomeLayers` | Function | Converts biome layer inclusion rules into a packed `Float32Array` suitable for shader consumption. |
| `BiomeCoverSource` | Interface | Defines the contract for a terrain element that can provide layer weights and plant density at a point. |
| `biomeCover` | Function | Calculates the final plant density weights by reading layer weights from a `BiomeCoverSource` and thinning them by the density provided for a specific channel ('trees' or 'grass'). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The system relies on a multi-stage calculation: first, `baseValue` uses `softNoise` to determine a normalized height (0-1). This height is then fed into `biomeWeightsFromBase` to generate initial weights based on biome `upTo` values, using `smoothstep` for smooth transitions. Finally, `applyBiomeOverrides` modifies these weights based on proximity to defined `BiomeOverride` zones. The `biomeField` function encapsulates this entire process, providing an interface for height modification (`add`) and weight retrieval (`weights`).
- **Side Effects:** None. The functions are deterministic calculations based on input parameters and noise generation.
- **Error Handling:** `readBiomeOptions` includes robust error handling by checking types and using fallback values (`num` helper) when parsing input data, preventing crashes from malformed JSON.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object (built-in).
- **Internal:** [./terrain-noise](/src/terrain/terrain-noise.ts)