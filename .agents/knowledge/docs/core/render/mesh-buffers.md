# SharedMeshBuffers (`src/core/render/mesh-buffers.ts`)

This file manages and caches GPU buffers for meshes, ensuring that meshes marked to share buffers upload their data to the WebGL context only once, even if multiple shaders use them.

## Look here to
- How do I retrieve the GPU buffers for a `MeshData` object on a specific WebGL context?
- Where is the logic to upload a `PackedMeshData` into shared GPU buffers?
- How do I explicitly release the shared buffers for a mesh on a context?
- What is the structure of the `InterleavedLayout` when using interleaved vertices?

## Not here
- The definition of `MeshData` or `PackedMeshData` objects themselves ([../mesh.md](/src/core/render/mesh.md) and [../packed-mesh.md](/src/core/render/packed-mesh.md)).
- The overall rendering pipeline flow ([index.md](/index.md)).

## How it works
### Caching Shared Buffers
1. Check the `shared` WeakMap for the given `WebGL2RenderingContext` (`gl`).
2. If the context map does not exist, initialize it.
3. Check the context's internal map (`byMesh`) for the specific `MeshData` object (`mesh`).
4. If buffers are not found, execute the provided `create` function to generate `SharedMeshBuffers`, increment `sharedBufferStats.uploads`, and store the result in the map.
5. Return the retrieved or newly created `SharedMeshBuffers`.

### Uploading Packed Mesh Buffers
1. Create a vertex buffer (`vertices`) and bind it to `gl.ARRAY_BUFFER`.
2. Upload `mesh.packedVertices` data to the vertex buffer using `gl.bufferData`.
3. Create an index buffer (`indices`) and bind it to `gl.ELEMENT_ARRAY_BUFFER`.
4. Upload `mesh.packedIndices` data to the index buffer using `gl.bufferData`.
5. Construct and return `SharedMeshBuffers`, setting position, normal, and uv to the single `vertices` buffer, and calculating the `interleaved` layout based on `mesh.layout`.

### Releasing Shared Buffers
1. Retrieve the buffers associated with the `mesh` for the given `gl` context from the `shared` map.
2. If buffers exist, delete the mesh entry from the context's map.
3. Iterate over all buffer handles in the returned buffers and call `gl.deleteBuffer()` for each non-null buffer.

## Changing it
### Modifying Interleaved Vertex Calculation
1. Locate `SharedMeshes.uploadPacked`.
2. Adjust the calculation within the `interleaved` object construction, specifically for `stride`, `position`, `normal`, `uv`, or `extra`, based on new vertex data requirements.
3. Ensure the corresponding `InterleavedLayout` interface is updated if the structure changes fundamentally.

### Changing Buffer Deletion Logic
1. Modify `SharedMeshes.release` to include or exclude specific buffer types (e.g., tangent, bitangent) from the `all` Set before calling `gl.deleteBuffer()`.
2. Verify that the `SharedMeshBuffers` interface reflects any changes to the buffer types being tracked.

## Contracts & pitfalls
- The `shared` WeakMap relies on the `MeshData` object reference remaining stable for the lifetime of the buffers on a given context.
- `SharedMeshes.release` must be called when a mesh is no longer drawn to prevent GPU memory leaks, as the cache does not automatically track usage counts.
- `SharedMeshes.uploadPacked` assumes `mesh.packedVertices` and `mesh.packedIndices` are correctly typed arrays compatible with WebGL buffer data.
- The `interleaved` layout calculation relies on `l.floats * 4` being the correct stride multiplier for the specific attribute layout.

## Configuration
No configuration.
