## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **QuadPrimitive** | [src/primitives/quad-primitive.ts](/src/primitives/quad-primitive.ts) |

This component is responsible for procedurally generating a standard quad (square) mesh geometry. It encapsulates the necessary vertex data, including positions, surface normals, and texture coordinates (UVs), required for rendering a flat, square plane. The primitive is constructed to be centered at the origin and aligned with the XY-plane by default.

This class extends [MeshData](/core/mesh.md) and serves as a concrete implementation of a geometric primitive within the engine's data model. It provides a standardized, reusable building block for rendering planar surfaces, allowing other systems to easily instantiate and utilize a defined quad shape.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `QuadPrimitive` | Class | Creates a new instance of QuadPrimitive. This constructor generates a single square plane mesh. The quad is centered at the origin (0,0,0) and lies on the XY-plane. Accepts an optional `size` parameter to define the side length. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor initializes arrays for vertices, normals, UVs, and indices. It utilizes an internal helper function, `addFace`, which takes the coordinates and attributes for four vertices of a face. This function populates the geometry arrays, defining the quad using two triangles (two sets of three indices). The geometry is then passed to the parent `MeshData` constructor.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [MeshData](/core/mesh.md)