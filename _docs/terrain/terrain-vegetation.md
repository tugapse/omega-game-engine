## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainVegetationBehaviour | [src/terrain/terrain-vegetation.ts](/src/terrain/terrain-vegetation.ts) |

This component is responsible for managing the scattering, rendering, and spatial interaction of vegetation (trees, plants) across the terrain chunks. It utilizes a scattering algorithm to place various `VegetationSpecies` instances based on terrain properties like height and density, and then aggregates these placements into optimized, instanced meshes for rendering.

It functions as a specialized `EntityBehaviour` attached to the terrain entity, acting as a service layer that translates abstract terrain data (heights, painting) into concrete, visible 3D objects. It integrates closely with [TerrainBehaviour](/src/terrain/terrain-behaviour.ts) to access grid data and manages the lifecycle of the rendered plant entities, including shadow updates and spatial collision checks via `pushOut`.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `VegetationPart` | Interface | Defines the mesh data and associated materials for a single part of a plant (e.g., trunk, crown). |
| `VegetationSpecies` | Interface | Extends `ScatterSpecies` and defines a specific type of plant, including its physical dimensions and constituent `VegetationPart`s. |
| `MeshPlacement` | Interface | Describes the transformation (position, scale, rotation) applied to a single instance of a mesh. |
| `mergePlaced` | Function | Combines multiple `MeshPlacement` instances of a single `MeshData` into one consolidated `MeshData`, correctly calculating normals based on scaling and rotation. |
| `treeParts` | Function | Generates the specific `MeshData` for the trunk and crown of a tree, supporting 'pine' or 'broadleaf' variants. |
| `plainMaterial` | Function | Creates a basic `LitMaterial` with specified color, specular strength, and roughness. |
| `defaultTrees` | Function | Returns a default array of `VegetationSpecies` instances, defining common plant types like 'Pinheiro' and 'Folhosa'. |
| `TerrainVegetationBehaviour` | Class | Manages the scattering and rendering of vegetation across the terrain. It handles chunk updates, shadow toggling, and spatial collision checks. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `refresh` method iterates over all terrain chunks, generating a unique key based on terrain state (`heightVersion`, `splatVersion`) and configuration (`speciesVersion`). If the key changes or the chunk hasn't been processed within the `perFrame` limit, the chunk is rebuilt. This involves calling `scatter` to generate `ScatterItem`s, grouping these items by mesh/material combination, and then using `InstancedMeshRendererBehaviour` to create and manage the actual `SceneEntity` instances for that chunk. The `pushOut` method implements local collision detection against plant trunks within a specified radius.
- **Side Effects:** Mutates the global state by adding and removing `SceneEntity` instances from the parent scene via `this.parent?.scene?.addEntity(e)` and `this.drop(e)`. It also mutates the internal state of `this.chunks` map.
- **Error Handling:** The `refresh` method includes checks (`if (!terrain || !scene) return;`) to gracefully handle cases where the necessary parent entities are not available.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec2`, `vec3`).
- **Internal:**
    - [../interfaces/json-serialized-data](/src/terrain/interfaces/json-serialized-data.ts)
    - [../behaviours/entity-behaviour](/src/terrain/behaviours/entity-behaviour.ts)
    - [../behaviours/renderer/instanced-mesh-renderer-behaviour](/src/terrain/behaviours/renderer/instanced-mesh-renderer-behaviour.ts)
    - [../core/render/instancing](/src/terrain/core/render/instancing.ts)
    - [../core/render/engine-quality](/src/terrain/core/render/engine-quality.ts)
    - [../core/color](/src/terrain/core/color.ts)
    - [../core/mesh](/src/terrain/core/mesh.ts)
    - [../entities/entity](/src/terrain/entities/entity.ts)
    - [../materials/lit-material](/src/terrain/materials/lit-material.ts)
    - [../primitives/lathe-primitive](/src/terrain/primitives/lathe-primitive.ts)
    - [../primitives/sphere-primitive](/src/terrain/primitives/sphere-primitive.ts)
    - [../shaders/lit-shader](/src/terrain/shaders/lit-shader.ts)
    - [./terrain-behaviour](/src/terrain/terrain-behaviour.ts)
    - [./terrain-data](/src/terrain/terrain-data.ts)
    - [./terrain-scatter](/src/terrain/terrain-scatter.ts)