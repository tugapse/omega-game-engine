## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-rock-mesh** | [src/terrain/terrain-rock-mesh.ts](/src/terrain/terrain-rock-mesh.ts) |

This component is responsible for procedurally generating 3D mesh data representing rocky terrain features. It achieves this by starting with an icosphere, which is then modified using Perlin-like noise functions (`noise3D`) to create irregular, lumpy, and chipped surfaces, simulating natural rock formations. The mesh is further processed to ensure it sits correctly on a flat ground plane at $y=0$ and is scaled into standardized "rock units."

This module serves as a geometric generator within the engine's terrain system. It consumes configuration parameters defined in the `RockShape` interface and produces a `MeshData` object, which is the standard data structure used by rendering components. It interacts with the noise generation utilities found in [src/terrain/terrain-rules.ts](/src/terrain/terrain-rules.ts) and relies on core vector math utilities from [gl-matrix](/gl-matrix).md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RockShape` | Interface | Defines the parameters for generating a rock mesh, including seed, detail level, lump/chip influence, and bottom flattening. |
| `DEFAULT_ROCK` | Constant | A predefined instance of `RockShape` providing default values for rock generation. |
| `icosphere` | Function | Generates the base geometry (points and faces) of an icosphere of a specified detail level. |
| `rockMesh` | Function | Generates a complete `MeshData` object for a rock based on the provided `RockShape` parameters. |
| `rockVariants` | Function | Generates an array of multiple rock meshes, each with a unique seed derived from the input shape. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The process involves generating an initial icosphere, perturbing its vertices using two distinct noise functions (lumps and chips) based on the rock's seed. The resulting vertices are then clamped and scaled to fit within a unit bounding box, ensuring the bottom surface is flat at $y=0$. Finally, the mesh is constructed, either using shared vertices with averaged normals (smooth) or unique vertices per face (faceted).
- **Side Effects:** None. The function operates purely on mathematical transformations and data structure creation.
- **Error Handling:** The `icosphere` function includes logic to handle detail levels, clamping the subdivision loop to a maximum of 4. The `rockMesh` function uses `Math.max` and `Math.min` to ensure division by zero is avoided when calculating scaling factors ($h$ and $w$).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec2`, `vec3` operations).
- **Internal:** [src/core/mesh.ts](/src/core/mesh.ts) (for `MeshData`), [src/terrain/terrain-rules.ts](/src/terrain/terrain-rules.ts) (for `noise3D`).