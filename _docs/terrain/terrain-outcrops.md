## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainOutcropsBehaviour | [src/terrain/terrain-outcrops.ts](/src/terrain/terrain-outcrops.ts) |

This component is responsible for procedurally generating and rendering rock outcrops—large, clustered rock formations—onto the terrain mesh. It calculates candidate rock placements based on terrain features like slope, height, and material layers, using noise functions to determine density and clustering. The resulting rock instances are then batched and rendered using instanced mesh techniques for performance.

It functions as a specialized rendering and generation service within the terrain system. It relies heavily on the [TerrainBehaviour](/src/terrain/terrain-behaviour.md) to access terrain data, and it integrates with rendering systems like [InstancedMeshRendererBehaviour](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.md) and [TerrainShader](/src/terrain/terrain-shader.md) to display the generated geometry.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `OutcropOptions` | Interface | Defines configuration parameters for rock outcrop generation, including density, size, slope constraints, and filling behavior. |
| `DEFAULT_OUTCROPS` | Constant | A predefined set of default values for `OutcropOptions`. |
| `ROCKS_CHANNEL` | Constant | A constant representing the plant channel index used specifically for rocks. |
| `OutcropRock` | Interface | Describes a single rock instance, detailing its variant, position (x, y, z), orientation (turn), and dimensions (width, height). |
| `OutcropGround` | Interface | Provides methods to query terrain data (grid, cover) at specific coordinates for outcrop placement checks. |
| `OutcropArea` | Interface | Defines a rectangular area in terrain space, specifying its corner and size. |
| `outcropRocks` | Function | Generates an array of `OutcropRock` instances by analyzing the terrain within a given area based on provided options. |
| `outcropMeshes` | Function | Generates an array of `MeshData` objects representing the base geometry for the rock meshes, scaled and prepared for instancing. |
| `outcropInstances` | Function | Converts an array of `OutcropRock` instances into an array of `Float32Array` buffers suitable for instanced rendering, grouped by rock variant. |
| `TerrainOutcropsBehaviour` | Class | The primary entity behaviour responsible for managing, updating, and rendering the rock outcrops on the terrain. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `TerrainOutcropsBehaviour.refresh()` method iterates over a grid of potential tile locations near the camera. For each tile, it calls `outcropRocks` to determine rock placements based on terrain properties. If rocks are found, `outcropInstances` prepares the instance data, which is then uploaded to the GPU via the associated renderers in `TerrainOutcropsBehaviour.upload()`. The `resolveLooks` method handles the setup of rendering materials and shaders based on configuration flags.
- **Side Effects:** Mutates the scene graph by adding and removing `SceneEntity` instances (`TerrainOutcropsBehaviour.resolveLooks` and `TerrainOutcropsBehaviour.dropRenderers`). It modifies the internal state (`this.tiles`, `this.dirty`) to trigger rendering updates.
- **Error Handling:** The `outcropRocks` function includes checks to skip candidates that fall outside the area bounds, lack terrain data (`!c`), or fail specific terrain checks (e.g., water level). The rendering setup uses checks like `if (!terrain || !scene) return;` in `refresh` to prevent crashes if dependencies are missing.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec2`, `vec3`), `Math` object.
- **Internal:** [TerrainBehaviour](/src/terrain/terrain-behaviour.md), [Camera](/src/entities/camera.md), [Color](/src/core/color.md), [EngineQuality](/src/core/render/engine-quality.md), [EntityBehaviour](/src/behaviours/entity-behaviour.md), [InstancedMeshRendererBehaviour](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md), [LitMaterial](/src/materials/lit-material.md), [LitShader](/src/shaders/lit-shader.md), [Mesh](/src/core/mesh.md), [Noise2D](/src/terrain/terrain-noise.md), [paintedFit](/src/terrain/terrain-data.md), [plantChannelIndex](/src/terrain/terrain-data.md), [TerrainChunkData](/src/terrain/terrain-data.md), [TerrainGrid](/src/terrain/terrain-data.md), [SceneEntity](/src/entities/entity.md), [TerrainShader](/src/terrain/terrain-shader.md), [rockMesh](/src/terrain/terrain-rock-mesh.md).