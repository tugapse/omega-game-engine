# SharedMeshBuffers (`src/core/render/mesh-buffers.ts`)

This file manages the caching and sharing of GPU buffers for meshes across different renderers within a single WebGL context to prevent redundant uploads.

## Look here to
- How do I ensure a mesh's buffers are released from the WebGL context when it's no longer needed?
- Where is the logic to upload a `PackedMeshData` into GPU buffers?
- How can I check if a specific `MeshData` already has shared buffers for a given `WebGL2RenderingContext`?
- What are the structure definitions for interleaved vertex data and shared buffers?

## Not here
- The definition of `MeshData` itself: provided by `../mesh`.
- The definition of `PackedMeshData`: provided by `../packed-mesh`.
- The main entry points for rendering or context management: likely in `index.ts` ([index.md](/index.md)).

## How it works
### Caching Shared Buffers for `MeshData`
1. The `SharedMeshes.buffers` method checks the `shared` WeakMap, keyed by the `WebGL2RenderingContext` (`gl`).
2. It retrieves the inner WeakMap keyed by the `MeshData` object.
3. If the buffers are not found for that `MeshData`, the provided `create` function is called to generate `SharedMeshBuffers`.
4. The new buffers are stored in the cache, and `sharedBufferStats.uploads` is incremented.
5. The stored buffers are returned.

### Uploading `PackedMeshData`
1. The `SharedMeshes.uploadPacked` method creates two new buffers: one for vertices (`gl.ARRAY_BUFFER`) and one for indices (`gl.ELEMENT_ARRAY_BUFFER`).
2. `gl.bufferData` is called to upload `mesh.packedVertices` and `mesh.packedIndices` to the respective buffers.
3. An `InterleavedLayout` is constructed based on `mesh.layout` to define the structure of the vertex buffer.
4. The resulting `SharedMeshBuffers` object is returned, containing the newly created buffers.

### Releasing Shared Buffers
1. The `SharedMeshes.release` method retrieves the buffers associated with a `MeshData` from the cache for a given `gl`.
2. If buffers exist, the entry is deleted from the cache.
3. All associated buffers (position, normal, uv, etc.) are iterated over, and `gl.deleteBuffer(b)` is called for each non-null buffer.

## Changing it
### Modifying the Interleaved Layout Calculation
1. Update the `InterleavedLayout` interface definition if new vertex attributes are required.
2. Modify the calculation within `SharedMeshes.uploadPacked` to reflect the new stride and attribute offsets based on the new layout structure.
3. Ensure that any consuming shader code is updated to match the new stride/offset values.

### Changing Buffer Release Logic
1. Modify `SharedMeshes.release` to include or exclude specific buffer types (e.g., only release position and indices).
2. If modifying which buffers are released, ensure that the corresponding `SharedMeshBuffers` structure is updated to reflect the change in expected buffer fields.

## Contracts & pitfalls
- The `MeshData` object must remain the same instance across calls to `SharedMeshes.buffers` for the cache to work correctly.
- `SharedMeshes.release` must be called when a mesh is no longer drawn to prevent GPU memory leaks, as the cache does not automatically track usage count.
- `SharedMeshes.uploadPacked` assumes `mesh.packedVertices` and `mesh.packedIndices` are valid typed arrays matching the expected structure.
- The `InterleavedLayout` calculation in `uploadPacked` relies on `l.floats * 4` for stride, which assumes a specific packing convention.

## Configuration
No configuration.
