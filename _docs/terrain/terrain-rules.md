## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Terrain Rules Implementation** | [src/terrain/terrain-rules.ts](/src/terrain/terrain-rules.ts) |

This component defines the data structures and functions necessary to determine how terrain layers are distributed across a 3D surface based on physical properties like height and slope, and procedural noise. Its primary responsibility is to encapsulate the ruleset—such as "grass on flat ground, rock on steep slopes"—which dictates the visual composition of the terrain.

It serves as a core data model and calculation service within the terrain generation pipeline. It takes abstract terrain parameters (height, slope, noise value) and uses these rules to calculate weights for various layers, which are then packed into uniform buffers for consumption by the rendering shader, as seen in the logic derived from [terrain.frag](/src/terrain/terrain.frag.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `TerrainLayer` | Interface | Defines the properties of a single terrain layer, including texture references, tiling, and placement rules (height, slope). |
| `makeLayer` | Function | Constructs a `TerrainLayer` object, applying sensible defaults and overriding them with provided partial rules. |
| `defaultLayers` | Function | Returns a predefined array of `TerrainLayer` instances representing a standard, layered terrain composition (Grass, Dirt, Rock, Snow). |
| `noise3D` | Function | Generates a pseudo-random, continuous value based on 3D coordinates using a hash-based noise function. |
| `ruleNoise` | Function | Calculates a specific noise value used by the terrain placement rules, combining two different frequency noise functions. |
| `terrainAutoWeights` | Function | Calculates the weight (influence) of each terrain layer at a specific point based on its height, slope, and noise value, respecting layer precedence. |
| `packLayerUniforms` | Function | Converts an array of `TerrainLayer` objects into structured `Float32Array` uniforms suitable for passing layer data to the rendering shader. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component implements several mathematical utilities: `fract` for fractional parts, `hash3D` for deterministic pseudo-randomness, and `noise3D` for generating Perlin-like noise. The core placement logic resides in `terrainAutoWeights`, which iteratively calculates layer influence using a `band` function (a smoothed step function) applied to height and slope criteria. Finally, `packLayerUniforms` serializes this structured data into flat arrays for GPU consumption.
- **Side Effects:** None. The component is purely computational, operating on input parameters to produce structured data arrays.
- **Error Handling:** The `band` function includes a fallback mechanism (`Math.max(blend, 0.0001)`) to prevent division by zero or undefined behavior when blending parameters are zero.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object (standard JavaScript math functions).
- **Internal:** [./terrain-textures](/src/terrain/terrain-textures.ts) (via `GroundKind`), [./terrain-data](/src/terrain/terrain-data.ts) (via `MAX_TERRAIN_LAYERS`).