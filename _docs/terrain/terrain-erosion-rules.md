## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **TerrainErosionRules** | [src/terrain/terrain-erosion-rules.ts](/src/terrain/terrain-erosion-rules.ts) |

This component defines the parameters and logic governing terrain erosion, encompassing both hydraulic (water drop) and thermal (earth slide) processes. It dictates *where* and *how strongly* erosion should occur based on terrain characteristics like slope, height, specific layers, and biomes, allowing for fine-grained control over geological simulation.

It functions as a core simulation service within the terrain generation pipeline. It consumes data from the terrain state, specifically via the [TerrainBehaviour](/src/terrain/terrain-behaviour.md), and applies modifications to the terrain geometry, which is managed by the [TerrainGrid](/src/terrain/terrain-data.md). The [TerrainErosionBehaviour](/src/terrain/terrain-erosion-rules.ts) class wraps these rules to integrate erosion into the entity lifecycle.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ErosionRules` | Interface | Defines the configuration structure for erosion parameters, including seed, drop strength, thermal rounds, and spatial/categorical constraints. |
| `DEFAULT_EROSION_RULES` | Constant | Provides a predefined, sensible set of initial values for `ErosionRules`. |
| `ErosionGround` | Interface | Describes the necessary data context required for calculating erosion weight at a specific terrain point, including grid access and optional weight retrieval methods. |
| `smoothstep` | Function | Calculates a smooth interpolation factor between 0 and 1 based on input values relative to defined bounds. |
| `band` | Function | Creates a localized weighting function using `smoothstep` to define a soft transition zone around a target value (slope or height). |
| `ruleWeight` | Function | Calculates the erosion influence weight (0 to 1) at a given terrain coordinate by combining slope, height, layer, and biome constraints defined in `ErosionRules`. |
| `thermalErosion` | Function | Simulates earth sliding by iteratively moving height from steeper vertices to lower neighbors based on the `talus` angle over a specified number of rounds. |
| `erodeByRules` | Function | Executes the full erosion process: calculates weights, applies hydraulic erosion (`erode`), runs thermal erosion, and blends the results back into the terrain heights based on the calculated weights. |
| `TerrainErosionBehaviour` | Class | An implementation of [EntityBehaviour](/src/behaviours/entity-behaviour.md) that manages and applies the erosion rules to a terrain entity, offering hooks for generation and chunk growth. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The erosion process is multi-staged. First, `ruleWeight` determines the influence factor at every vertex using smooth, soft-edged functions (`band`). Second, hydraulic erosion is applied via the external `erode` function for specified chunks. Third, `thermalErosion` simulates mass wasting across the affected area. Finally, the resulting height changes are blended into the original heights using the weights calculated in step one, ensuring smooth transitions at rule boundaries.
- **Side Effects:** Mutates the state of the `TerrainGrid` by calling `grid.setVertexHeight` within `thermalErosion` and by modifying chunk heights within `erodeByRules`. It also interacts with the terrain history system (`t.history.save(o)`).
- **Error Handling:** `ruleWeight` returns 0 if the height is undefined. `erodeByRules` returns `false` if no chunks are provided or if no erosion parameters (`drops` or `thermal`) are set.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec3`).
- **Internal:** [TerrainBehaviour](/src/terrain/terrain-behaviour.md), [EntityBehaviour](/src/behaviours/entity-behaviour.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md), [TerrainChunkData](/src/terrain/terrain-data.md), [TerrainGrid](/src/terrain/terrain-data.md), [TerrainNoise](/src/terrain/terrain-noise.md), [TerrainBrush](/src/terrain/terrain-brush.md).