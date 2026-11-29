## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **TerrainGrassBehaviour** | [src/terrain/terrain-grass.ts](/src/terrain/terrain-grass.ts) |

This component is responsible for procedurally generating and rendering grass tufts across a terrain surface. It manages the lifecycle of grass instances, determining which tiles to render based on camera proximity, terrain height, and configured density. It handles the complex logic of generating individual grass tufts using geometric primitives and packing them into instanced mesh buffers for efficient rendering.

It functions as a specialized `EntityBehaviour` that integrates tightly with the terrain system, specifically requiring access to the [TerrainBehaviour](/src/terrain/terrain-behaviour.md) to query terrain data like height and layer coverage. It manages the state of rendered tiles, ensuring that tiles are created, updated, and dropped dynamically as the camera moves within the scene.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `GrassTuftOptions` | Interface | Defines parameters for generating a single grass tuft, including blade count, spread, and lean. |
| `DEFAULT_TUFT` | Constant | A required implementation of `GrassTuftOptions` providing default values for grass tuft generation. |
| `grassTuft` | Function | Generates a `MeshData` object representing a single grass tuft based on provided options. |
| `GrassKind` | Interface | Describes a specific type of grass, including its tuft options, physical dimensions, and color properties. |
| `GRASS_PRESETS` | Constant | An array containing predefined `GrassKind` configurations for common grass types. |
| `GrassOptions` | Interface | Defines global parameters for grass rendering, such as density, layers to cover, and water level. |
| `DEFAULT_GRASS` | Constant | A default implementation of `GrassOptions`. |
| `GrassCover` | Type | A function signature used to sample the coverage weight of grass layers at a specific world coordinate. |
| `grassTile` | Function | Generates the instance data (`Float32Array`) and count for all grass tufts within a single terrain tile, applying coverage sampling. |
| `grassFalloff` | Function | Calculates a falloff factor based on the distance from the camera relative to the tile's radius. |
| `splitGrass` | Function | Distributes the instances from a single tile's data across multiple `GrassKind` groups based on weighted probabilities and noise patterns. |
| `TerrainGrassBehaviour` | Class | The main behaviour class that manages the rendering, updating, and state of all grass tiles in the scene. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `TerrainGrassBehaviour` uses a tile-based culling and generation system (`refresh`). It calculates the required tiles based on camera distance and terrain height, using `grassTile` to generate instance data for each tile. If multiple grass kinds are active, `splitGrass` is used to partition the instances according to defined weights and noise patterns. The rendering is managed by instanced mesh renderers attached to transient `SceneEntity` objects.
- **Side Effects:** Mutates the scene graph by adding and removing `SceneEntity` instances (`this.parent!.scene!.addEntity(e)` and `this.parent?.scene?.removeEntity(p.entity)`). It also mutates the internal state of the `TerrainGrassBehaviour` by updating the `this.tiles` map and `this.version`.
- **Error Handling:** The `grassTile` function includes checks for null terrain chunks (`if (!c || c.holeAtLocal(...)) continue;`) and checks against water levels (`if (o.water !== null && h < o.water + 0.1) continue;`) to prevent rendering errors in invalid terrain areas.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec2`, `vec3`).
- **Internal:** [../interfaces/json-serialized-data.md](/src/terrain/interfaces/json-serialized-data.md) (for `JsonSerializedData`), [../behaviours/entity-behaviour.md](/src/terrain/behaviours/entity-behaviour.md) (for `EntityBehaviour`), [../behaviours/renderer/instanced-mesh-renderer-behaviour.md](/src/terrain/behaviours/renderer/instanced-mesh-renderer-behaviour.md) (for `InstancedMeshRendererBehaviour`), [../core/color.md](/src/core/color.md) (for `Color`), [../core/mesh.md](/src/core/mesh.md) (for `Mesh`, `MeshData`), [../core/render/instancing.md](/src/core/render/instancing.md) (for `INSTANCE_FLOATS`, `packInstance`), [../core/render/engine-quality.md](/src/core/render/engine-quality.md) (for `EngineQuality`, `TerrainQuality`), [../entities/camera.md](/src/entities/camera.md) (for `Camera`), [../entities/entity.md](/src/entities/entity.md) (for `SceneEntity`), [../materials/lit-material.md](/src/materials/lit-material.md) (for `LitMaterial`), [../shaders/lit-shader.md](/src/shaders/lit-shader.md) (for `LitShader`), [./terrain-behaviour.md](/src/terrain/terrain-behaviour.md) (for `TerrainBehaviour`), [./terrain-data.md](/src/terrain/terrain-data.md) (for `TerrainGrid`), [./terrain-noise.md](/src/terrain/terrain-noise.md) (for `Noise2D`, `seededRandom`).