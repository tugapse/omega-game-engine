# PackedMeshData (`src/core/packed-mesh.ts`)

This file defines `PackedMeshData`, a specialized mesh structure that stores vertex data as interleaved `Float32Array`s, optimized for direct upload to GPU buffers shared across multiple renderers.

## Look here to
- How to create a `PackedMeshData` instance from raw interleaved vertex and index arrays.
- Where to find the definition of `PROP_VERTEX_LAYOUT` for baked props.
- How to calculate the bounding sphere (`localSphere`) for a mesh given its interleaved data.
- What the `vertexCount` and `indexCount` properties return for this mesh type.

## Not here
- The definition of `MeshData` itself, which is inherited by `PackedMeshData` ([core/mesh.md](/core/mesh.md)).
- The definition of `Sphere`, which is used by `PackedMeshData` and `packedSphere` ([core/render/culling.md](/core/render/culling.md)).
- The logic for rendering or using the mesh buffers, which relies on the shared nature of the buffers mentioned in the class description.

## How it works
### Creating a PackedMeshData instance
1. An instance of `PackedMeshData` is created by passing `packedVertices` (`Float32Array`), `packedIndices` (`Uint16Array` or `Uint32Array`), and an optional `layout` (`VertexLayout`).
2. The constructor sets `providedNormals` to `true` and `sharesBuffers` to `true`.
3. The `localSphere` is calculated by calling `packedSphere(packedVertices, layout)` on the input data.

### Calculating the Bounding Sphere
1. `packedSphere` takes `vertices` (`Float32Array`) and `layout` (`VertexLayout`).
2. It determines the number of vertices (`n`) based on `layout.floats`.
3. It iterates through all vertices to find the minimum and maximum extent (x0, x1, y0, y1, z0, z1) to define the bounding box center.
4. It calculates the squared radius (`r2`) by finding the maximum squared distance from the calculated center to any vertex.
5. It returns a `Sphere` object containing the center and the square root of `r2` (the radius).

## Changing it
### Modifying the default vertex layout for baked props
1. Update the `PROP_VERTEX_LAYOUT` constant in `src/core/packed-mesh.ts` to reflect the new `floats` count or attribute offsets.
2. If the change affects how data is interpreted by rendering systems, ensure consumers of `PackedMeshData` are updated.

### Changing the mesh creation entry point
1. Modify the static method `PackedMeshData.fromInterleaved` in `src/core/packed-mesh.ts` if a new default layout or validation logic is required during mesh construction.

## Contracts & pitfalls
- The `packedVertices` array must contain interleaved data according to the `layout.floats` definition for the vertex count calculation to be correct.
- The `localSphere` calculation assumes the bounding box center is sufficient for the sphere center, and the radius is the maximum distance from that center.
- `PackedMeshData` overrides `calculateNormals` and `calculateTangentsAndBitangents` to do nothing, relying on the input data being complete, which is a contract for this mesh type.

## Configuration
No configuration.
