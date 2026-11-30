## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| PlanePrimitive | /primitives/plane-primitive.ts |

This component is responsible for generating a procedurally defined plane mesh. It constructs the necessary geometric data—vertices, normals, UV coordinates, and indices—to represent a flat, square surface defined by a specified resolution. The plane is inherently centered at the origin and oriented parallel to the XZ-plane.

This class serves as a concrete implementation of a mesh data structure, extending [MeshData](/core/mesh.md). It is utilized by the [ObjectInstanciator] to provide pre-calculated, reusable geometric primitives for rendering within the application's scene graph.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| PlanePrimitive | Class | Represents a procedurally generated plane primitive. |
| PlanePrimitive.instanciate | Static Method | Factory method used by ObjectInstanciator to create a PlanePrimitive instance, accepting optional geometric arrays. |
| PlanePrimitive | Constructor | Creates a new instance, generating a square plane mesh based on the provided resolution. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor iterates based on the provided `resolution` to calculate the coordinates for vertices, setting the Y-coordinate to 0.0. It then populates arrays for normals (always pointing up, `(0.0, 1.0, 0.0)`) and UVs based on the grid position. A subsequent loop calculates triangle indices by defining two triangles for every quad segment in the grid.
- **Side Effects:** None.
- **Error Handling:** The constructor enforces a minimum resolution of 1 by using `Math.max(1, Math.floor(resolution))` to ensure valid mesh generation.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [MeshData](/core/mesh.md)