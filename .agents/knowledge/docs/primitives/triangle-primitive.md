# TrianglePrimitive (`primitives/triangle-primitive.ts`)

This file defines the `TrianglePrimitive` class, which represents a fixed, procedurally generated 2D triangle mesh centered at the origin, inheriting from `MeshData`.

## Look here to
- How to instantiate a standard, centered 2D triangle mesh.
- Where the hardcoded vertex, normal, and UV data for the triangle is defined.
- How to create a new mesh primitive based on the `TrianglePrimitive` structure.

## Not here
- General mesh data structures: defined in `core/mesh.ts`.
- How to use the primitive in a rendering pipeline: this file only defines the data structure.

## How it works
### Instantiating TrianglePrimitive
1. An instance of `TrianglePrimitive` is created by calling `new TrianglePrimitive()`.
2. The constructor initializes fixed arrays for `vertices` (3 points), `normals` (3 points), `uvs` (3 points), and `indices` ([0, 1, 2]).
3. `super(vertices, normals, uvs, indices)` is called to pass the defined geometry data up to the parent `MeshData` class.

## Changing it
### Modifying the Triangle Geometry
1. Modify the `vertices`, `normals`, `uvs`, or `indices` arrays within the `constructor` of `TrianglePrimitive`.
2. Ensure that if vertices are changed, the corresponding `normals` and `uvs` are updated to maintain geometric consistency.
3. No other files need to change as this is a self-contained primitive definition.

## Contracts & pitfalls
- The triangle is hardcoded to lie on the XY-plane (Z=0.0).
- The winding order for the indices ([0, 1, 2]) is fixed as Counter-Clockwise (CCW).
- The primitive assumes the parent `MeshData` correctly handles the provided `vec3` and `vec2` data structures from `gl-matrix`.

## Configuration
No configuration.
