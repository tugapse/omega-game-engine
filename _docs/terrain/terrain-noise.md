## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Terrain Noise Generation** | [src/terrain/terrain-noise.ts](/src/terrain/terrain-noise.ts) |

This component is responsible for generating procedural terrain relief using seeded 2D gradient noise and fractal summation (Octaves). It provides mechanisms to create height maps that are deterministic based on a provided seed, ensuring that terrain chunks generated independently will align correctly when placed together. It supports advanced features like warping and island effects to modify the base noise output.

Architecturally, this code functions as a core utility service within the terrain generation pipeline. It consumes configuration from [BiomeOptions](/src/terrain/terrain-biomes.md) and utilizes data structures like [TerrainGrid](/src/terrain/terrain-data.md) to apply the generated height functions across the map structure. It is a foundational component relied upon by functions like [generateRelief](/src/terrain/terrain-noise.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `seededRandom(seed: number): () => number` | Function | Creates a seeded pseudo-random number generator function based on the input seed. |
| `Noise2D` | Class | Implements 2D gradient noise generation using a permutation table derived from a seed. The `get` method samples the noise at specific coordinates. |
| `ReliefOptions` | Interface | Defines configuration parameters for generating terrain relief, including scale, octaves, persistence, and amplitude. |
| `relief(noise: Noise2D, x: number, z: number, o: Required<ReliefOptions>): number` | Function | Calculates the final height value at a given (x, z) coordinate by summing multiple octaves of noise according to the provided options. |
| `DEFAULT_RELIEF` | Constant | A predefined set of default values conforming to the `Required<ReliefOptions>` structure. |
| `ReliefArea` | Interface | Defines a rectangular bounding box in terrain space used to constrain relief calculations. |
| `ReliefFieldOptions` | Interface | Extends `ReliefOptions` to include advanced modifiers like `warp` and `island` effects, and optionally integrates biome data via `BiomeOptions`. |
| `DEFAULT_RELIEF_FIELD` | Constant | A predefined set of default values conforming to `Required<Omit<ReliefFieldOptions, 'biomes'>>`. |
| `ReliefFunctions` | Interface | Defines the output structure containing the height function and an optional biome weight function for a generated relief field. |
| `smoothstep(a: number, b: number, x: number): number` | Function | Calculates a smooth interpolation factor between 0 and 1 based on the input value `x` relative to bounds `a` and `b`. |
| `heightField(options: ReliefFieldOptions = {}, area?: ReliefArea, image?: Heightmap | null, overrides: BiomeOverride[] = []): (x: number, z: number) => number` | Function | Generates a height function that can either sample from noise or an external `Heightmap`, applying warping and island effects based on `ReliefFieldOptions`. |
| `reliefField(options: ReliefFieldOptions = {}, area?: ReliefArea, image?: Heightmap | null, overrides: BiomeOverride[] = []): ReliefFunctions` | Function | Generates the complete relief field, returning both the height function and the biome weight function (if biomes are present). |
| `generateFrom(grid: TerrainGrid, height: (x: number, z: number) => number): void` | Function | Iterates over all chunks in a [TerrainGrid](/src/terrain/terrain-data.md) and populates their height arrays using the provided height function. |
| `generateRelief(grid: TerrainGrid, options: ReliefFieldOptions = {}): void` | Function | A convenience wrapper that generates the full relief field (including biome weights if applicable) and writes the resulting heights into the provided [TerrainGrid](/src/terrain/terrain-data.md). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The system relies on `Noise2D` to generate base fractal noise. The `relief` function iteratively sums these noise values, scaling and modifying them based on persistence and octaves. `reliefField` wraps this by applying coordinate warping (using secondary noise generators) and an optional island falloff effect. If an `image` is provided, the height calculation switches from noise sampling to bilinear interpolation on the provided `Heightmap` data. Biome integration involves calling `biomeField` to generate weights that are added to the height calculation.
- **Side Effects:** The `generateFrom` and `generateRelief` functions mutate the state of the provided `TerrainGrid` by writing height values into its internal arrays.
- **Error Handling:** The `smoothstep` function clamps its input to the range [0, 1] to prevent extrapolation outside the intended interpolation bounds. The `relief` function uses `Math.min/Math.max` to clamp the normalized height `t` between 0 and 1 before applying sharpness.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object methods (`Math.cos`, `Math.sin`, `Math.pow`, `Math.min`, `Math.max`, `Math.hypot`).
- **Internal:** [TerrainGrid](/src/terrain/terrain-data.md), [gridArea](/src/terrain/terrain-heightmap.md), [Heightmap](/src/terrain/terrain-heightmap.md), [biomeField](/src/terrain/terrain-biomes.md), [BiomeOptions](/src/terrain/terrain-biomes.md), [BiomeOverride](/src/terrain/terrain-biomes.md).