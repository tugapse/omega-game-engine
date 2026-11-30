## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **TerrainMesh** | [src/terrain/terrain-mesh.ts](/src/terrain/terrain-mesh.ts) |

This component is responsible for generating the geometric data (vertices and indices) required to render a single terrain chunk. It handles the complex construction of both the main height grid mesh and the surrounding skirt mesh, which is crucial for hiding rendering cracks between adjacent chunks at different levels of detail. The system supports Level of Detail (LOD) selection, allowing distant chunks to be represented by fewer vertices for performance.

This module acts as a core geometry generation service within the terrain rendering pipeline. It consumes data from [TerrainChunkData](/src/terrain/terrain-data.md) and utilizes constants like `TERRAIN_LODS` to determine mesh complexity. It provides specialized functions for generating collision meshes, which are distinct from the visual rendering meshes.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `TERRAIN_LODS` | Constant | Defines the maximum number of levels of detail available for terrain rendering. |
| `chunkVertexCount` | Function | Calculates the total number of vertices required for a chunk mesh, including both the grid and the skirt. |
| `skirtSource` | Function | Determines the grid coordinates $(i, j)$ corresponding to a specific skirt vertex position given the chunk size, side, and vertex index along that side. |
| `chunkIndices` | Function | Generates the triangle indices for the chunk mesh at a specified LOD, optionally respecting a hole mask. |
| `chunkCollisionMesh` | Function | Generates a simplified triangle mesh suitable for collision detection, excluding holes and edge geometry. |
| `fillChunkVertices` | Function | Populates the position, normal, and UV arrays for a chunk, generating both the grid vertices and the skirt vertices based on terrain data and a specified skirt depth. |
| `chooseLod` | Function | Selects the appropriate LOD level for a chunk based on its distance from the camera and a provided distance threshold array. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The functions implement geometric calculations based on grid topology. `chunkIndices` uses bitwise operations derived from the LOD to determine which cells are drawn, while `chunkCollisionMesh` iterates over the height map to form triangles, skipping cells marked as holes. `fillChunkVertices` calculates vertex positions and normals, projecting the skirt vertices downwards by `skirtDepth`.
- **Side Effects:** The function `fillChunkVertices` mutates the external `positions`, `normals`, and `uvs` `Float32Array` arguments passed into it.
- **Error Handling:** `chunkIndices` handles the case where `holes` is null by defaulting to drawing all cells. The `chooseLod` function includes a fallback to `Math.min(distances.length, TERRAIN_LODS - 1)` if the distance exceeds all defined thresholds.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [TerrainChunkData](/src/terrain/terrain-data.md), [TerrainGrid](/src/terrain/terrain-data.md).