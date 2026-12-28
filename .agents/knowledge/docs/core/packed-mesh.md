# PackedMeshData (`src/core/packed-mesh.ts`)

This file defines `PackedMeshData`, a specialized mesh structure that stores vertex data as interleaved `Float32Array`s and indices, optimized for direct GPU buffer sharing across multiple renderers.

## Look here to
- How to create a `PackedMeshData` instance from raw interleaved vertex and index arrays.
- Where the `PROP_VERTEX_LAYOUT` defines the structure of baked prop vertex attributes.
- How to calculate the bounding sphere (`localSphere`) for a mesh based on its interleaved data.
- What the `vertexCount` and `indexCount` properties return for this packed mesh type.

## Not here
- The definition of `MeshData` itself, which is inherited by `PackedMeshData` ([core/mesh.md](/src/core/mesh.md)).
- The definition of the `Sphere` type, used for bounding volume calculations ([core/render/culling.md](/src/core/render/culling.md)).
- The logic for buffer sharing, which is indicated by `this.sharesBuffers = true` in the constructor.

## How it works
### Creating a PackedMeshData
1. `PackedMeshData.fromInterleaved` is called with `vertices` (Float32Array), `indices` (Uint16Array | Uint32Array), and an optional `layout`.
2. A new `PackedMeshData` instance is created, setting `providedNormals = true` and `sharesBuffers = true`.
3. The `localSphere` is calculated by calling `PackedMeshData.sphereOf` using the provided `packedVertices` and `layout`.

### Calculating Bounding Sphere
1. `PackedMeshData.sphereOf` is called with `vertices` and `layout`.
2. It determines the number of vertices (`n`) based on `vertices.length / layout.floats`.
3. It iterates through all vertices to find the minimum and maximum extents (x0, x1, y0, y1, z0, z1) to define the bounding box center (cx, cy, cz).
4. It iterates again to find the maximum squared distance (`r2`) from the center to any vertex.
5. The resulting `Sphere` is returned with the calculated center and $\sqrt{r2}$ as the radius.

## Changing it
### Modifying the default vertex layout
1. Update the `PROP_VERTEX_LAYOUT` constant in `src/core/packed-mesh.ts`.
2. If the change affects how data is interpreted by rendering systems, ensure related rendering code is updated to match the new `floats` count.

### Changing how the bounding sphere is calculated
1. Modify the logic within `PackedMeshData.sphereOf` in `src/core/packed-mesh.ts`.
2. If the calculation relies on specific vertex components (e.g., only position), ensure the loop correctly accesses the position components based on `layout.position`.

## Contracts & pitfalls
- The `packedVertices` must contain interleaved data where each vertex occupies exactly `layout.floats` floats.
- The `localSphere` calculation assumes the mesh is centered around its bounding box; this is a fixed calculation and cannot be dynamically updated after construction.
- `calculateNormals` and `calculateTangentsAndBitangents` are overridden to do nothing, meaning these attributes are not computed by this class and must be provided externally or assumed to be present in the interleaved data.

## Configuration
No configuration.
