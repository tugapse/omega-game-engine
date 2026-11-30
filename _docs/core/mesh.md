## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **MeshData** | [src/core/mesh.ts](/src/core/mesh.ts) |

This component defines the `MeshData` class, which serves as the core data structure for representing geometric meshes in the system. It encapsulates fundamental mesh attributes such as vertex positions (`vec3[]`), vertex normals (`vec3[]`), texture coordinates (`vec2[]`), and connectivity information via indices (`number[]`). It also supports optional storage for tangent and bitangent vectors, crucial for advanced rendering techniques like normal mapping.

The `MeshData` class is central to the application's data model, acting as the concrete implementation of the `IMeshData` interface. It is designed to be serializable via `JsonSerializable`, allowing mesh data to be persisted or transmitted. The companion `Mesh` class wraps `MeshData` to provide a reference-counted or shared instance mechanism within the application's broader scene graph or asset management system.

| Component | Source File |
| :--- | :--- |
| **Mesh** | [src/core/mesh.ts](/src/core/mesh.ts) |

The `Mesh` class acts as a container or reference wrapper around a `MeshData` instance. Its primary responsibility is to manage and expose the underlying geometric data in a way that supports serialization and sharing across different parts of the engine. It ensures that the complex geometric data structure (`MeshData`) is managed correctly when interacting with the engine's serialization pipeline.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `MeshData.instanciate()` | Static Method | Creates a new `MeshData` instance, providing default empty arrays for optional components. |
| `MeshData` | Class | Base class for geometric mesh data, implements `IMeshData` and `JsonSerializable`. |
| `MeshData.getBoundingBox()` | Static Method | Calculates the axis-aligned bounding box for the mesh based on its vertices. Returns `null` if no vertices exist. |
| `MeshData.getBoundingSphere()` | Static Method | Calculates the smallest bounding sphere enclosing the mesh, using the centroid as the center. Returns `null` if no vertices exist. |
| `MeshData.invertNormals()` | Method | Multiplies all stored normal vectors by -1, effectively flipping the orientation of all faces. |
| `MeshData.calculateTangentsAndBitangents()` | Method | Computes the tangent and bitangent vectors for every vertex using vertex positions, normals, and UV coordinates. |
| `MeshData.toJsonObject()` | Method | Serializes the current mesh data state into a `JsonSerializedData` object. |
| `MeshData.fromJson()` | Method | Populates the mesh data instance from a provided `JsonSerializedData` object. |
| `Mesh` | Class | Wrapper class holding a reference to a `MeshData` instance. |
| `Mesh.toJsonObject()` | Method | Serializes the `Mesh` wrapper, including the serialized `MeshData`. |
| `Mesh.fromJson()` | Method | Deserializes the `Mesh` wrapper, reconstructing the internal `MeshData` instance. |

## 3. Implementation Details & Side Effects
- **Core Logic:** `MeshData` implements geometric calculations like normal averaging (`calculateNormals`), bounding volume derivation (`getBoundingBox`, `getBoundingSphere`), and tangent space calculation (`calculateTangentsAndBitangents`). These calculations iterate over triangle indices to derive per-vertex properties by accumulating face contributions. Serialization/deserialization relies on standard object mapping.
- **Side Effects:** `console.warn` and `console.log` are used for reporting warnings and successful operations during calculations (e.g., invalid indices, normal inversion).
- **Error Handling:** `calculateNormals` checks for zero vertices and handles invalid indices within triangles by skipping them and logging a warning. `calculateTangentsAndBitangents` checks for the presence of indices, UVs, and normals before proceeding.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`, `uuid`
- **Internal:** [./json-serializable](/src/core/json-serializable.ts), [../interfaces/json-serialized-data](/src/interfaces/json-serialized-data.ts), [../interfaces/meshData](/src/interfaces/meshData.ts), [./bounding-box](/src/core/bounding-box.ts)