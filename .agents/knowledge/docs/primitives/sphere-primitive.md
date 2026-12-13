# SpherePrimitive (`src/primitives/sphere-primitive.ts`)

This file defines the `SpherePrimitive` class, which extends `MeshData` to procedurally generate the vertex, normal, UV, and index data for a sphere mesh.

## Look here to
- How to change the resolution (slices/stacks) of the generated sphere mesh
- Where to modify the radius of the sphere primitive
- How the spherical coordinates are mapped to vertices and normals
- How the triangle indices are generated to ensure correct winding order

## Not here
- The base structure for mesh data: defined in `core/mesh.ts`.
- The underlying vector math utilities: imported from `gl-matrix`.

## How it works
### Constructing the Sphere Mesh
1. The constructor initializes arrays for vertices, normals, UVs, and indices.
2. Nested loops iterate based on `stacks` (latitude) and `slices` (longitude) to calculate spherical coordinates (x, y, z) for each point.
3. For each point, the vertex position, normalized normal vector, and UV coordinates (u, v) are calculated and pushed to their respective arrays.
4. A second set of nested loops iterates over the grid to generate triangle indices, forming quads from two triangles each, ensuring counter-clockwise winding order.
5. Finally, `super(vertices, normals, uvs, indices)` is called to initialize the parent `MeshData`.

## Changing it
### Adjusting Sphere Resolution
1. Modify the `slices` parameter in the `SpherePrimitive` constructor to change the number of vertical segments.
2. Modify the `stacks` parameter in the `SpherePrimitive` constructor to change the number of horizontal segments.
3. Verify that the index generation loops correctly handle the new dimensions.

### Changing Sphere Size
1. Modify the `radius` parameter passed to the `SpherePrimitive` constructor.
2. Ensure that the resulting `MeshData` is used correctly by downstream rendering systems.

## Contracts & pitfalls
- The index generation relies on the assumption that `slices` and `stacks` are non-negative integers.
- The winding order is explicitly set to counter-clockwise for triangles; altering this requires changing the index pushing logic.
- The generated normals are derived directly from the vertex positions and must be normalized, as implemented.

## Configuration
No configuration.
