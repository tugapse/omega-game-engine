## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| LathePrimitive | [src/primitives/lathe-primitive.ts](/src/primitives/lathe-primitive.ts) |

This component is responsible for generating the geometric data (vertices, normals, UVs, indices) for a surface of revolution, commonly known as a lathe primitive. It takes a profile defined by a series of [radius, height] points and sweeps this profile around the Y-axis over a specified angle. This allows for the creation of shapes like vases, bottles, or bowling pins.

As a subclass of [MeshData](/src/core/mesh.md), this primitive serves as a concrete implementation of a geometric shape within the rendering pipeline. It provides a standardized way to define complex, rotationally symmetric 3D models that can be consumed by the engine's rendering system.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| LathePrimitive | Class | Represents a surface of revolution. Instantiated via `instanciate()` or by providing a custom profile. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor calculates the geometry by iterating over each point in the input profile. For each profile point, it generates a set of vertices, normals, and UV coordinates by sweeping the point across the specified angle (`sweep`) using trigonometric functions. The indices are then generated to form triangular faces connecting the points generated at adjacent profile segments. The `instanciate()` method provides a default, closed profile.
- **Side Effects:** None.
- **Error Handling:** The code includes fallbacks for division by zero when calculating lengths (`|| 1`) to ensure mathematical stability during normal and UV calculation.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [MeshData](/src/core/mesh.md)