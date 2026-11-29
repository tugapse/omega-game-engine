## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-scatter.ts** | [src/terrain/terrain-scatter.ts](/src/terrain/terrain-scatter.ts) |

This component is responsible for determining the placement and characteristics of individual plant instances within a specific terrain chunk. It iterates over a jittered grid across the chunk, evaluating each potential location against a set of criteria to see if any species can grow there. The placement logic uses noise functions and density parameters to simulate natural distribution patterns, ensuring that the resulting plant placements are deterministic based on the chunk seed and coordinates.

This file acts as a core generation service within the terrain system. It takes raw terrain data, species definitions, and scattering options to produce an array of `ScatterItem` objects. It relies on data structures from [./terrain-data](/src/terrain/terrain-data.md) and noise generation utilities from [./terrain-noise](/src/terrain/terrain-noise.md) to perform its calculations.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ScatterSpecies` | Interface | Defines the physical and ecological properties of a plant species, including which terrain layers it requires, height constraints, and slope tolerance. |
| `ScatterOptions` | Interface | Holds configuration parameters for the scattering process, such as the random seed, overall density, and environmental factors like water level and woods influence. |
| `DEFAULT_SCATTER` | Constant | A predefined set of default values for `ScatterOptions` used when specific options are not provided. |
| `ScatterItem` | Interface | Represents a single, placed plant instance in the terrain, containing its world coordinates, species index, scale, and rotation. |
| `LayerCover` | Type | A function signature that accepts terrain coordinates and returns an array representing the coverage weight of various terrain layers at that point. |
| `smoothstep` | Function | Calculates a smooth interpolation factor between 0 and 1 based on input values relative to defined bounds. |
| `speciesFit` | Function | Calculates a fitness score (0 to 1) for a given `ScatterSpecies` at a specific terrain point by checking layer coverage, height, and slope constraints. |
| `scatter` | Function | The main entry point; processes a terrain chunk, applying scattering rules based on species definitions and options, returning an array of placed `ScatterItem`s. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `scatter` function iterates over a grid derived from the chunk size and cell density. For each point, it calculates the fitness of every species using `speciesFit`, which incorporates layer coverage, height fading, and slope checks. A probabilistic selection mechanism, influenced by the calculated fitness and a noise-derived wood factor, determines if a plant is placed and which species it is.
- **Side Effects:** None. The function operates purely on input data structures (`TerrainGrid`, `TerrainChunkData`, `species`, `cover`, `options`) and returns a new array of `ScatterItem`s.
- **Error Handling:** The function includes checks to immediately return an empty array if the density is non-positive or if no species are provided. It also skips points that are holes in the terrain or fall below the defined water level plus shore buffer.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec3`).
- **Internal:** [./terrain-data](/src/terrain/terrain-data.md), [./terrain-noise](/src/terrain/terrain-noise.md).