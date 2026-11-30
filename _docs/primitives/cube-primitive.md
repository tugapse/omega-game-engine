## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| CubePrimitive | [src/primitives/cube-primitive.ts](/src/primitives/cube-primitive.ts) |

This component defines the `CubePrimitive` class, which is responsible for procedurally generating the geometric data (vertices, normals, UV coordinates, and indices) required to render a standard cube mesh. It encapsulates the complex mathematical construction of a cube's faces, ensuring that all necessary attributes for rendering are correctly populated based on a specified size.

This class serves as a concrete implementation of a mesh data structure, extending [MeshData](/core/mesh.md). It provides a standardized, reusable primitive for geometry generation within the engine, allowing other systems to easily instantiate and utilize a basic cubic shape without needing to manually define the 36 vertices and 36 indices.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CubePrimitive.instanciate` | Static Method | Creates a new `CubePrimitive` instance, optionally accepting initial geometry data. |
| `CubePrimitive` | Class | Represents a procedurally generated cube primitive, inheriting from `MeshData`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor calculates the geometry by defining a helper function, `addFace`. This function takes the coordinates, normals, and UVs for four vertices of a face and populates the internal arrays for vertices, normals, UVs, and indices. The constructor then calls `addFace` six times, once for each face of the cube (Front, Back, Top, Bottom, Right, Left), using predefined coordinates and face normals. Finally, it calls `super()` to initialize the inherited `MeshData` with the generated arrays.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [MeshData](/core/mesh.md)