## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-scatter.ts** | [src/terrain/terrain-scatter.ts](/src/terrain/terrain-scatter.ts) |

This component is responsible for determining the placement of individual plant instances within a specific terrain chunk based on environmental suitability and density parameters. It iterates over a jittered grid within the chunk, calculating how well each plant species fits the local terrain conditions, such as layer coverage, height, and slope.

It functions as a core generation service within the terrain system, taking raw terrain data ([TerrainGrid](/src/terrain/terrain-data.md)) and chunk data ([TerrainChunkData](/src/terrain/terrain-data.md)) to produce a list of discrete plant placements ([ScatterItem](/src/terrain/terrain-scatter.md)). This output is essential for rendering vegetation on the map.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ScatterSpecies` | Interface | Defines the criteria for a plant species, including which terrain layers it grows on, height constraints, and slope tolerance. |
| `ScatterOptions` | Interface | Configuration object controlling the scattering process, such as overall density, cell size, and noise parameters. |
| `DEFAULT_SCATTER` | Constant | A predefined set of default values for `ScatterOptions`. |
| `ScatterItem` | Interface | Represents a single placed plant instance, containing its world coordinates, species index, scale, and orientation. |
| `LayerCover` | Type | A function signature defining how the coverage of terrain layers is queried at a specific point. |
| `smoothstep` | Function | Calculates a smooth interpolation factor between 0 and 1 based on input values relative to a range. |
| `speciesFit` | Function | Calculates a suitability score (0 to 1) for a given species at a point, considering height and slope constraints. |
| `scatter` | Function | The main entry point; calculates and returns an array of `ScatterItem`s for a given terrain chunk based on species definitions and options. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `scatter` function iterates over a grid defined by `o.cell`. For each grid point, it calculates terrain properties (height, slope) and queries layer coverage via `cover`. It then evaluates every species using `speciesFit`, applying density and noise modifiers derived from `o.woods` and `o.open`. A weighted random selection process determines if a plant is placed and which species it is.
- **Side Effects:** None. The function operates purely on input data structures (`TerrainGrid`, `TerrainChunkData`) and returns a new array of items.
- **Error Handling:** The function includes checks to skip iterations if `o.density <= 0` or if no species are provided. It also checks for water levels (`o.water`) to prevent growth below the water line or on the shore.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec3`)
- **Internal:** [./terrain-data.ts](/src/terrain/terrain-data.md), [./terrain-noise.ts](/src/terrain/terrain-noise.md)