## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **TerrainVegetation** | [src/terrain/terrain-vegetation.ts](/src/terrain/terrain-vegetation.ts) |

This component is responsible for managing the procedural scattering and rendering of vegetation (trees, plants) across the terrain chunks. It determines where different species should grow based on terrain properties, manages the placement data for each instance, and handles the rendering setup using instanced meshes for performance.

It functions as a specialized service layer within the terrain system, extending [EntityBehaviour](/src/behaviours/entity-behaviour.ts). It relies heavily on [TerrainBehaviour](/src/terrain/terrain-behaviour.ts) to access terrain data, and it utilizes scattering logic defined in [terrain-scatter.ts](/src/terrain/terrain-scatter.ts) to populate its chunk data structures.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `VegetationPart` | Interface | Defines the mesh data and associated materials for a single part of a plant (e.g., trunk or crown). |
| `VegetationSpecies` | Interface | Extends [ScatterSpecies](/src/terrain/terrain-scatter.ts), defining a specific plant type including its height, radius, and constituent parts. |
| `MeshPlacement` | Interface | Describes the transformation (position, scale, rotation) of a single mesh instance. |
| `mergePlaced` | Function | Takes a base mesh part and an array of placements, merging them into a single, scaled, and transformed `MeshData`. |
| `treeParts` | Function | Constructs the mesh data for a tree trunk and crown, supporting 'pine' or 'broadleaf' variants. |
| `plainMaterial` | Function | Creates a basic [LitMaterial](/src/materials/lit-material.ts) with specified color properties. |
| `defaultTrees` | Function | Generates a default array of [VegetationSpecies](/src/terrain/terrain-vegetation.ts) representing pine and broadleaf types for a given terrain layer. |
| `TerrainVegetationBehaviour` | Class | The main entity behaviour responsible for scattering, updating, and rendering vegetation across the terrain chunks. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `TerrainVegetationBehaviour` maintains a map of chunks (`chunks`) storing the scattered items and resulting entities. The `refresh` method iterates over all terrain chunks, checks if the chunk's state (height, splat, etc.) or the vegetation configuration (`speciesVersion`) has changed, and if so, calls the `scatter` function from [terrain-scatter.ts](/src/terrain/terrain-scatter.ts). It then builds optimized, instanced meshes for all found plant parts using `buildMeshes`. The `pushOut` method implements collision detection against plant trunks within a specified radius.
- **Side Effects:** Mutates the scene by adding and removing `SceneEntity` instances (specifically, instanced renderers) to the parent's scene. It modifies the state of the `TerrainVegetationBehaviour` instance (e.g., `chunks`, `speciesVersion`).
- **Error Handling:** The `refresh` method includes checks to prevent building during strokes if `holdDuringStrokes` is true and the terrain history is open. The `pushOut` method handles division by zero when calculating distance (`Math.hypot(ox, oz) || 1`).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec2`, `vec3`).
- **Internal:**
    - [JsonSerializedData](/src/interfaces/json-serialized-data.ts)
    - [EntityBehaviour](/src/behaviours/entity-behaviour.ts)
    - [InstancedMeshRendererBehaviour](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.ts)
    - [packInstance](/src/core/render/instancing.ts)
    - [EngineQuality](/src/core/render/engine-quality.ts)
    - [Color](/src/core/color.ts)
    - [Mesh](/src/core/mesh.ts)
    - [SceneEntity](/src/entities/entity.ts)
    - [LitMaterial](/src/materials/lit-material.ts)
    - [LathePrimitive](/src/primitives/lathe-primitive.ts)
    - [SpherePrimitive](/src/primitives/sphere-primitive.ts)
    - [LitShader](/src/shaders/lit-shader.ts)
    - [TerrainBehaviour](/src/terrain/terrain-behaviour.ts)
    - [biomeCover](/src/terrain/terrain-biomes.ts)
    - [TerrainGrid](/src/terrain/terrain-data.ts)
    - [DEFAULT_SCATTER](/src/terrain/terrain-scatter.ts)
    - [scatter](/src/terrain/terrain-scatter.ts)
    - [ScatterItem](/src/terrain/terrain-scatter.ts)
    - [ScatterOptions](/src/terrain/terrain-scatter.ts)
    - [ScatterSpecies](/src/terrain/terrain-scatter.ts)