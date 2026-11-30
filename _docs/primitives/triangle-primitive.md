## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TrianglePrimitive | [src/primitives/triangle-primitive.ts](/src/primitives/triangle-primitive.ts) |

This component defines the `TrianglePrimitive` class, which serves as a concrete implementation of a basic geometric primitive—a 2D triangle. Its primary responsibility is to encapsulate all necessary vertex data (positions, normals, texture coordinates) and connectivity information required to render a single, fixed triangle centered at the origin on the XY-plane.

This class functions as a fundamental data model within the rendering pipeline. By extending [MeshData](/core/mesh.md), it provides a specific, ready-to-use instance of mesh data that can be passed to the rendering system for drawing, fitting into the application's core geometry representation layer.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| TrianglePrimitive | Class | Represents a procedurally generated 2D triangle primitive, inheriting from MeshData. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor initializes the primitive by hardcoding three vertices, their corresponding normals (all pointing along the Z-axis), and UV coordinates. It then constructs the mesh data structure by passing these arrays and the index array `[0, 1, 2]` up to the parent `MeshData` constructor.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../core/mesh.md](/core/mesh.md)