# SpherePrimitive (`src/primitives/sphere-primitive.ts`)

This file defines the `SpherePrimitive` class, which extends `MeshData` to procedurally generate the vertex, normal, UV, and index data for a sphere mesh based on specified radius, slices, and stacks.

## Look here to
- How do I adjust the resolution (slices/stacks) of the sphere mesh?
- Where is the logic for generating the sphere's vertices and normals?
- How can I modify the sphere's radius during instantiation?
- What is the structure of the generated triangle indices for the sphere?

## Not here
- The base structure for mesh data storage: defined in `core/mesh.ts`.
- The mathematical vector operations used during generation: provided by `gl-matrix`.

## How it works
### Constructing the Sphere Mesh
1. Initialize empty arrays for `vertices`, `normals`, `uvs`, and `indices`.
2. Loop through `stacks` (latitude lines, controlling $\phi$) and `slices` (longitude lines, controlling $\theta$).
3. Inside the loops, calculate Cartesian coordinates $(x, y, z)$ using spherical coordinates based on the input `radius`, $\phi$, and $\theta$.
4. Push the calculated vertex, the normalized normal vector derived from the vertex, and the corresponding UV coordinate $(u, v)$ to their respective arrays.
5. After generating all points, loop through `stacks` and `slices` again to generate triangle indices.
6. For each grid cell, two triangles are formed to create a quad, ensuring counter-clockwise winding order by pushing indices: `(first, first + 1, second)` and `(first + 1, second + 1, second)`.
7. Finally, call `super(vertices, normals, uvs, indices)` to initialize the parent `MeshData`.

## Changing it
### Changing Sphere Resolution
1. Modify the default values for `slices` (default 32) or `stacks` (default 16) in the `constructor` signature.
2. If changing defaults is insufficient, modify the input parameters passed when instantiating `SpherePrimitive`.

### Adjusting Sphere Geometry
1. Modify the calculation of $x, y, z$ within the nested loops in the `constructor` to alter the geometric shape (e.g., changing the projection or scaling factor).
2. Adjust the logic for generating `indices` if a different winding order or triangulation pattern is required.

## Contracts & pitfalls
- The constructor relies on `gl-matrix` functions (`vec3.normalize`, `vec3.fromValues`) being available and functioning correctly.
- The index generation assumes a grid structure where `slices + 1` points exist along the longitude lines for any given latitude line.
- The winding order is strictly enforced as counter-clockwise for the resulting triangles.

## Configuration
No configuration.
