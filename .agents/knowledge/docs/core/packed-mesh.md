# PackedMeshData (`src/core/packed-mesh.ts`)

This file defines `PackedMeshData`, a specialized mesh structure that stores vertex data in interleaved `Float32Array`s and indices, optimized for direct GPU buffer upload and shared rendering across multiple renderers.

## Look here to
- How to create a `PackedMeshData` instance from raw interleaved vertex and index arrays.
- Where the bounding sphere (`localSphere`) for a mesh is calculated from the interleaved data.
- What the `PROP_VERTEX_LAYOUT` defines for vertex attribute packing.
- How to determine the number of vertices (`vertexCount`) from the packed vertex array.

## Not here
- The definition of `MeshData` itself, which is inherited by `PackedMeshData` ([core/mesh.md](/src/core/mesh.md)).
- The specific implementation of the `Sphere` type, which is used for bounding volumes ([core/render/culling.md](/src/core/render/culling.md)).
- The logic for rendering or using the mesh buffers, which relies on the mesh being shared ([core/mesh-buffers.ts](/src/core/mesh-buffers.ts)).

## How it works
### Creating a PackedMeshData instance
1. Instantiate `PackedMeshData` by providing `packedVertices` (`Float32Array`), `packedIndices` (`Uint16Array` or `Uint32Array`), and an optional `layout` (`VertexLayout`, defaulting to `PROP_VERTEX_LAYOUT`).
2. The constructor sets `providedNormals = true` and `sharesBuffers = true`.
3. It calculates the `localSphere` by calling `PackedMeshData.sphereOf(packedVertices, layout)`.

### Calculating the Bounding Sphere
1. Call `PackedMeshData.sphereOf(vertices, layout)` with the interleaved vertex data and layout.
2. If the vertex count is zero, return a sphere with radius 0.
3. Iterate through all vertices to find the minimum and maximum bounds (x0/x1, y0/y1, z0/z1) based on the position offset (`p`) in the layout.
4. Calculate the center (`cx, cy, cz`) as the average of the min/max bounds.
5. Iterate through all vertices again to find the maximum squared distance (`r2`) from the calculated center.
6. Return the sphere containing the center and the square root of the maximum squared distance.

## Changing it
### Modifying the default vertex layout
1. Update the `PROP_VERTEX_LAYOUT` constant in `src/core/packed-mesh.ts` to change the attribute packing structure.
2. If changing the layout affects how data is generated elsewhere, ensure the upstream data generation process is updated to match the new `floats` count and attribute offsets.

### Changing the sphere calculation logic
1. Modify the `PackedMeshData.sphereOf` static method in `src/core/packed-mesh.ts`.
2. If the calculation needs to use a different bounding method (e.g., using the mesh's bounding box instead of the sphere), update the logic within `sphereOf`.
3. Verify that any consumers relying on the sphere's radius or center are compatible with the new calculation.

## Contracts & pitfalls
- The `packedVertices` array must be correctly interleaved according to the `VertexLayout` provided, as the code relies on fixed offsets (`position: 0`, `normal: 3`, etc.).
- `calculateNormals()` and `calculateTangentsAndBitangents()` are overridden to do nothing, meaning these calculations are not performed by this class.
- The `localSphere` calculation assumes the mesh's center can be derived from the min/max bounds of the position attribute.
- The `vertexCount` calculation relies strictly on `packedVertices.length / this.layout.floats`.

## Configuration
No configuration.
