## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **TerrainGrassBehaviour** | [src/terrain/terrain-grass.ts](/src/terrain/terrain-grass.ts) |

This component is responsible for procedurally generating and rendering grass tufts across a terrain surface based on defined parameters. It manages the lifecycle of grass tiles, determining which tiles need to be created, updated, or removed based on the camera's proximity and terrain changes. The grass is rendered using instanced meshes, allowing for efficient drawing of numerous individual tufts.

It acts as a specialized `EntityBehaviour` that integrates tightly with the [TerrainBehaviour](/src/terrain/terrain-behaviour.md). It reads terrain data, calculates grass coverage using functions like [biomeCover](/src/terrain/terrain-biomes.md), and then uses [grassTile](/src/terrain/terrain-grass.ts) to generate the necessary rendering data, which is then managed by the [InstancedMeshRendererBehaviour](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `GrassTuftOptions` | Interface | Defines the geometric and aesthetic properties for a single grass tuft instance. |
| `DEFAULT_TUFT` | Constant | A required, default configuration object for `GrassTuftOptions`. |
| `grassTuft` | Function | Generates a `MeshData` object representing a single grass tuft based on provided options. |
| `GrassKind` | Interface | Describes a specific type of grass, including its tuft options, physical dimensions, and color properties. |
| `GRASS_PRESETS` | Constant | An array containing predefined, ready-to-use `GrassKind` configurations. |
| `GrassOptions` | Interface | Defines the overall parameters for grass generation across a tile area, such as density, layers, and water level. |
| `DEFAULT_GRASS` | Constant | A required, default configuration object for `GrassOptions`. |
| `GrassCover` | Type | A function signature used to calculate the coverage weight of grass layers at a specific point. |
| `grassTile` | Function | Calculates the instance data (`Float32Array`) and count for all grass tufts within a specific terrain tile, incorporating coverage data. |
| `grassFalloff` | Function | Calculates a falloff factor based on the distance from the center of a tile, determining how much grass should be visible at that distance. |
| `splitGrass` | Function | Distributes the total count of grass tufts from a tile across multiple `GrassKind` types based on weighted probability and patch noise. |
| `TerrainGrassBehaviour` | Class | Manages the entire grass rendering system for the terrain, handling tile creation, updating, and destruction based on camera position. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `TerrainGrassBehaviour` operates by maintaining a map of active grass tiles (`this.tiles`). In its `refresh` method, it determines the required tile area based on the camera's reach and terrain height. It then checks if existing tiles match the current configuration key (`this.kindsKey`). If a tile is missing or outdated, it calls `make`, which uses `grassTile` to generate instance data. If multiple grass kinds are present, `splitGrass` is used to partition the instances among the different kinds, which are then rendered by specialized `InstancedMeshRendererBehaviour` instances.
- **Side Effects:** The component mutates the scene graph by adding and removing `SceneEntity` instances (which hold the grass renderers) to the parent scene. It also mutates the internal state of `this.tiles` and `this.version`.
- **Error Handling:** The code includes checks to ensure necessary components like `terrain` and `scene` are available before attempting to refresh. Fallbacks are used when calculating grass coverage or when no grass kinds are defined.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec2`, `vec3`), `Float32Array` (standard JS array type).
- **Internal:** [JsonSerializedData](/src/interfaces/json-serialized-data.md), [EntityBehaviour](/src/behaviours/entity-behaviour.md), [InstancedMeshRendererBehaviour](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.md), [Color](/src/core/color.md), [Mesh](/src/core/mesh.md), [INSTANCE_FLOATS](/src/core/render/instancing.md), [EngineQuality](/src/core/render/engine-quality.md), [Camera](/src/entities/camera.md), [SceneEntity](/src/entities/entity.md), [LitMaterial](/src/materials/lit-material.md), [LitShader](/src/shaders/lit-shader.md), [TerrainBehaviour](/src/terrain/terrain-behaviour.md), [biomeCover](/src/terrain/terrain-biomes.md), [paintedFit](/src/terrain/terrain-data.md), [TerrainGrid](/src/terrain/terrain-data.md), [Noise2D](/src/terrain/terrain-noise.md), [seededRandom](/src/terrain/terrain-noise.md).