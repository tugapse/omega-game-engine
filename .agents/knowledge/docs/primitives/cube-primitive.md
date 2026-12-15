# CubePrimitive (`src/primitives/cube-primitive.ts`)

This file defines the `CubePrimitive` class, which extends `MeshData` to procedurally generate the geometry (vertices, normals, UVs, and indices) for a standard cube based on a specified size.

## Look here to
- How to instantiate a cube primitive with a specific size?
- Where is the logic for generating the 6 faces of the cube geometry?
- How can I override the default instantiation behavior?
- What are the base geometric components (vertices, normals, UVs, indices) used by this primitive?

## Not here
- The definition of `MeshData` itself, which this class extends ([core/mesh.md](/core/mesh.md)).
- The utility functions for vector math like `vec2` and `vec3` from `gl-matrix`.
- How the resulting `CubePrimitive` is used in rendering pipelines.

## How it works
### Instantiating a CubePrimitive
1. The `CubePrimitive.instanciate()` static method is called to create a new instance, which defaults to using the standard constructor.
2. The constructor is called, accepting an optional `size` parameter (defaulting to 2.0).
3. The constructor calculates `halfSize` from the input `size`.
4. The private helper function `addFace` is called six times, once for each face (Front, Back, Top, Bottom, Right, Left).
5. `addFace` appends the 4 vertices, 4 normals, 4 UVs, and 6 indices (two triangles) for the face to the internal arrays.
6. Finally, `super(vertices, normals, uvs, indices)` is called to initialize the parent `MeshData` with the generated geometry data.

## Changing it
### Changing the default cube size
1. Modify the default value in the `constructor(size: number = 2.0)` signature.
2. If the size change requires recalculating vertex positions, ensure the `halfSize` calculation remains correct relative to the new default.

### Modifying face geometry or normals
1. Locate the specific `addFace` call corresponding to the face to be modified (e.g., "Front face (+Z)").
2. Adjust the hardcoded vertex coordinates (`v0` through `v3`) and the face normal vector.
3. Update the UV coordinates (`uv0` through `uv3`) if the texture mapping needs to change for that face.

## Contracts & pitfalls
- The `CubePrimitive` relies on `MeshData` correctly handling the aggregation of `vertices`, `normals`, `uvs`, and `indices` passed to its `super()` call.
- The face generation logic assumes a standard axis-aligned cube structure; altering the `addFace` implementation without updating all 6 calls will result in an incomplete or corrupted mesh.
- The indices are calculated based on the running count of vertices added by `addFace` (e.g., `0 * 4`, `1 * 4`), so changing the vertex count per face requires adjusting the index base offsets.

## Configuration
No configuration.
