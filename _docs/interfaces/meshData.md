## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| IMeshData | [src/interfaces/meshData.ts](/src/interfaces/meshData.ts) |

This component defines the `IMeshData` interface, which serves as the canonical structure for representing geometric mesh data within the application. It encapsulates all necessary components for rendering 3D geometry, including vertex positions (`vertices`), surface normals (`normals`), texture coordinates (`uvs`), and connectivity information (`indices`). It also provides optional fields for advanced rendering techniques like normal mapping (`tangents`, `bitangents`).

This interface acts as a core data model within the application's rendering pipeline. By extending `JsonSerializable` from [../core/json-serializable](/src/core/json-serializable.md), it ensures that mesh data can be easily serialized and deserialized for persistence or network transfer. It also defines methods for geometric calculations, allowing mesh data to be manipulated directly before rendering.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| IMeshData | Interface | Defines the structure for geometric mesh data, including vertices, normals, UVs, indices, and optional tangents/bitangents. |
| calculateNormals() | Method | Calculates smooth normals for the mesh based on its vertices and indices. |
| invertNormals() | Method | Inverts the direction of all normal vectors in the mesh. |
| calculateTangentsAndBitangents() | Method | Calculates tangents and bitangents for the mesh. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The interface defines the expected structure and behavior for mesh data manipulation. Methods like `calculateNormals` and `calculateTangentsAndBitangents` imply internal algorithms for deriving geometric properties from raw vertex and index data.
- **Side Effects:** None. The interface itself defines structure and methods, but the implementation details of these methods (which are not provided here) would dictate side effects.
- **Error Handling:** None specified in the interface definition.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../core/json-serializable](/src/core/json-serializable.md)