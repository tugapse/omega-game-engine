## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Culling Logic** | [core/render/culling.ts](/core/render/culling.ts) |

This component provides mathematical utilities essential for visibility culling in a 3D rendering pipeline. Its primary responsibility is to determine whether geometric objects, represented by bounding spheres, are visible within the camera's view frustum. It also handles the calculation of local bounding spheres for mesh data and transforms these spheres into world space using matrix transformations.

This code functions as a core utility service within the rendering subsystem. It relies on geometric primitives and matrix math to perform spatial queries, allowing the engine to efficiently skip rendering objects that are outside the camera's view. It interfaces with mesh data structures, specifically [MeshData](/core/mesh.md), to derive object bounds.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Sphere` | Interface | Defines a bounding sphere structure containing a center vector (`vec3`) and a radius (`number`). |
| `createSphere()` | Function | Constructs and returns a new, zeroed `Sphere` instance. |
| `frustumPlanes(m: mat4, out: Float32Array)` | Function | Calculates the six planes defining the view frustum from a view-projection matrix (`m`). The planes are stored in the output array, with normals pointing inside the frustum. |
| `sphereInFrustum(planes: Float32Array, center: vec3, radius: number)` | Function | Checks if a sphere is entirely contained within the volume defined by the provided frustum planes. |
| `localBoundingSphere(meshData: MeshData | undefined)` | Function | Computes the tightest bounding sphere for a mesh in its local space. It uses a `WeakMap` to cache results based on the mesh's vertex array. |
| `maxScale(m: mat4)` | Function | Calculates the maximum scaling factor applied by a transformation matrix (`m`) along its axes, used to correctly scale radii into world space. |
| `transformSphere(out: Sphere, local: Sphere, m: mat4)` | Function | Transforms a sphere from local space to world space using a transformation matrix (`m`), updating both the center position and scaling the radius by the matrix's maximum scale. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `frustumPlanes` function derives the six plane equations from the rows of the view-projection matrix. `sphereInFrustum` tests the distance of the sphere's center to each plane against the sphere's radius. `localBoundingSphere` iterates over all vertices of a mesh to find the minimum and maximum extent, calculating the sphere's center as the midpoint and the radius as the distance to the farthest vertex. `transformSphere` applies standard matrix transformation to the center and scales the radius by the result of `maxScale`.
- **Side Effects:** The `localBoundingSphere` function mutates the internal `localSpheres` `WeakMap` to cache computed sphere data based on the input `vertices` array.
- **Error Handling:** `localBoundingSphere` returns `null` if the input `MeshData` is undefined or if the mesh has no vertices. `frustumPlanes` handles potential division by zero during normalization by defaulting the length to 1 if `Math.hypot` returns 0.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `mat4`, `vec3`)
- **Internal:** [MeshData](/core/mesh.md)