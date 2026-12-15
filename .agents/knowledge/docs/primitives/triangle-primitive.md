# TrianglePrimitive (`primitives/triangle-primitive.ts`)

This file defines the `TrianglePrimitive` class, which represents a fixed, procedurally generated 2D triangle mesh centered at the origin.

## Look here to
- Modify the vertex positions of the default triangle primitive.
- Change the texture coordinates (UVs) used by the triangle.
- Alter the winding order or vertex data for the triangle primitive.
- Instantiate a new triangle primitive for rendering.

## Not here
- General mesh data structure definitions: defined in [core/mesh.md](/core/mesh.md).
- Core rendering pipeline execution: handled elsewhere.

## How it works
### Instantiating TrianglePrimitive
1. A new `TrianglePrimitive` instance is created.
2. The constructor initializes fixed arrays for `vertices` (3 points), `normals` (3 points), `uvs` (3 points), and `indices` ([0, 1, 2]).
3. The instance calls `super(vertices, normals, uvs, indices)` to initialize the base `MeshData` properties.

## Changing it
### Adjusting Vertex Coordinates
1. Modify the `vertices` array within the `TrianglePrimitive` constructor.
2. Ensure the new coordinates are valid `vec3` structures compatible with `gl-matrix`.

### Changing Texture Mapping
1. Modify the `uvs` array within the `TrianglePrimitive` constructor.
2. Verify the new `vec2` values correspond to the desired texture mapping across the triangle faces.

## Contracts & pitfalls
- The primitive is hardcoded to be centered at the origin on the XY-plane.
- The indices `[0, 1, 2]` define a counter-clockwise (CCW) winding order, which is assumed by rendering systems.
- The primitive relies on `MeshData` from [core/mesh.md](/core/mesh.md) for its underlying data structure.

## Configuration
No configuration.
