# QuadPrimitive (`src/primitives/quad-primitive.ts`)

This file defines the `QuadPrimitive` class, which is a concrete implementation of `MeshData` representing a procedurally generated square plane mesh centered at the origin on the XY-plane.

## Look here to
- How to change the default size of the generated quad primitive.
- How to modify the vertex, normal, and UV data generation logic for the quad.
- Where the `QuadPrimitive` inherits its core mesh structure from.
- How to adjust the face definition (e.g., changing the normal vector or UV mapping).

## Not here
- The definition of `MeshData` itself: found in [core/mesh.md](/core/mesh.md).
- The specific vector math utilities like `vec2` and `vec3`: imported from "gl-matrix".

## How it works
### Constructing the QuadPrimitive
1. The `QuadPrimitive` constructor is called with an optional `size` parameter (defaulting to 2.0).
2. `halfSize` is calculated as `size / 2.0`.
3. An internal helper function, `addFace`, is used to populate `vertices`, `normals`, `uvs`, and `indices` arrays.
4. `addFace` is called once to define the front face (+Z) of the quad, using specific hardcoded coordinates, a normal of `[0.0, 0.0, 1.0]`, and UV coordinates mapping the plane.
5. Finally, `super(vertices, normals, uvs, indices)` is called to initialize the parent `MeshData` object with the generated geometry data.

## Changing it
### Adjusting the Quad Size
1. Modify the default value passed to the `size` parameter in the `QuadPrimitive` constructor signature.
2. If the size calculation needs to be dynamic, adjust the calculation of `halfSize` within the constructor.

### Changing the Face Geometry
1. Modify the hardcoded coordinates passed to `addFace` for the front face (e.g., changing `[-halfSize, -halfSize, 0]` to a new vertex position).
2. Update the normal vector `[0.0, 0.0, 1.0]` if the quad needs to face a different direction.
3. Adjust the UV coordinate arrays passed to `addFace` if the texture mapping needs to change.

## Contracts & pitfalls
- The quad is strictly defined to lie on the XY-plane (Z=0) in its initial construction.
- The geometry generation relies on the `MeshData` contract to correctly store and interpret the collected `vertices`, `normals`, `uvs`, and `indices`.
- The `addFace` helper assumes a specific winding order (two triangles forming a square) which must be maintained if the face structure is altered.

## Configuration
No configuration.
