# QuadPrimitive (`src/primitives/quad-primitive.ts`)

This file defines `QuadPrimitive`, a concrete implementation of `MeshData` that generates a square plane mesh centered at the origin on the XY-plane.

## Look here to
- How to generate a square plane mesh geometry from a side length.
- Where to find the implementation for a basic quad primitive.
- How to extend or modify the geometry generation logic for a quad.

## Not here
- The base structure and methods for mesh data storage: ([core/mesh.md](/core/mesh.md)).
- The overall entry points for rendering or scene management: ([index.md](/index.md)).

## How it works
### Constructing a QuadPrimitive
1. The `QuadPrimitive` constructor is called with an optional `size` parameter (defaulting to 2.0).
2. `halfSize` is calculated as `size / 2.0`.
3. Geometry arrays (`vertices`, `normals`, `uvs`, `indices`) are initialized.
4. The helper function `addFace` is used to define the geometry for the front face (+Z).
5. `addFace` pushes four vertices, four normals (all set to `[0.0, 0.0, 1.0]`), and four UV coordinates into their respective arrays.
6. The indices are populated to form two triangles defining the quad.
7. Finally, `super(vertices, normals, uvs, indices)` calls the parent constructor from `MeshData` to finalize the mesh data.

## Changing it
### Changing the Quad's Orientation
1. Modify the hardcoded vertex positions within the `addFace` call inside the constructor.
2. Adjust the normal vector `[0.0, 0.0, 1.0]` if the quad needs to face a different direction.
3. Ensure the `super()` call receives the updated geometry arrays.

### Changing the Quad's Size
1. Modify the default value of the `size` parameter in the constructor signature.
2. Adjust the calculation of `halfSize` if size scaling logic needs to be more complex than simple division.

## Contracts & pitfalls
- The quad is hardcoded to lie on the XY-plane with a normal of `[0.0, 0.0, 1.0]`.
- The geometry generation assumes a standard quad structure defined by two triangles.
- The constructor relies on `MeshData` (from `../core/mesh`) to correctly ingest the generated vertex, normal, UV, and index arrays.

## Configuration
No configuration.
