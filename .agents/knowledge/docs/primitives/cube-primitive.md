# CubePrimitive (`src/primitives/cube-primitive.ts`)

This file defines the `CubePrimitive` class, which extends `MeshData` to represent a procedurally generated cube geometry with defined vertices, normals, and UV coordinates.

## Look here to
- How to instantiate a cube primitive with a specific size.
- Where the geometric data (vertices, normals, UVs, indices) for the cube is constructed.
- How to override the instantiation process for `CubePrimitive`.

## Not here
- General mesh data structure definitions: see [core/mesh.md](/core/mesh.md).
- Top-level application routing or initialization logic: see [index.md](/index.md).

## How it works
### Instantiating a CubePrimitive
1. `CubePrimitive.instanciate()` is called, which returns a new `CubePrimitive` instance, ignoring any provided initial geometry data.
2. The `constructor(size: number = 2.0)` is executed.
3. The `addFace` helper function is called six times (once for each face: Front, Back, Top, Bottom, Right, Left).
4. `addFace` appends the necessary vertices, normals, and UV coordinates to internal arrays, and populates the `indices` array using base indices for each face.
5. Finally, `super(vertices, normals, uvs, indices)` is called to initialize the parent `MeshData` with the generated geometry.

## Changing it
### Adjusting the Cube Size
1. Modify the default value in the `constructor(size: number = 2.0)` signature.
2. If specific face dimensions need adjustment, modify the `halfSize` calculation or the hardcoded coordinates within the `addFace` calls.

### Modifying Face Geometry or Normals
1. Locate the specific face definition (e.g., "Front face (+Z)").
2. Update the `vec3` coordinates passed to `addFace` to change vertex positions.
3. Update the `vec3` normal passed to `addFace` to change the face's orientation.
4. Update the `vec2` UV coordinates passed to `addFace` to change texture mapping for that face.

## Contracts & pitfalls
- The `addFace` helper function assumes that the geometry data (vertices, normals, uvs) for a face is defined by 4 vertices, and the indices are constructed as two triangles (6 indices total).
- The `instanciate` static method currently ignores all input parameters (`vertices`, `normals`, `uvs`, `indices`) and always returns a default, newly constructed cube.
- The cube is constructed with 6 faces, each defined by 4 vertices, resulting in $6 \times 4 = 24$ vertices total.

## Configuration
No configuration.
