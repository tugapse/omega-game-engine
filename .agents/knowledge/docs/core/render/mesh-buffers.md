# Mesh Buffers Management (`src/core/render/mesh-buffers.ts`)

This file manages the caching and uploading of GPU buffers for meshes, allowing multiple renderers to share the same vertex and index data on a given WebGL context.

## Look here to
- How to ensure a mesh's buffers are only uploaded once per WebGL context?
- Where is the logic to release shared buffers when a mesh is no longer in use?
- How to upload buffers specifically for a `PackedMeshData` object?
- What are the structure definitions for interleaved vertex data and shared buffers?

## Not here
- The definition of `MeshData` or `PackedMeshData` structures ([../mesh.md](/src/core/render/mesh.md) or [../packed-mesh.md](/src/core/render/packed-mesh.md)).
- The overall application entry point or routing logic ([index.md](/index.md)).

## How it works
### Caching Shared Buffers
1. `sharedMeshBuffers` is called with a `WebGL2RenderingContext` (`gl`) and a `MeshData` object (`mesh`).
2. It checks the `shared` WeakMap to see if buffers exist for that `gl` and `mesh`.
3. If not found, the provided `create` function is called to generate `SharedMeshBuffers`, the buffers are stored in the cache, and `sharedBufferStats.uploads` is incremented.
4. The existing or newly created buffers are returned.

### Uploading Packed Mesh Buffers
1. `uploadPacked` is called with a `WebGL2RenderingContext` (`gl`) and a `PackedMeshData` object (`mesh`).
2. It creates two new `WebGLBuffer` objects: one for vertices (`vertices`) and one for indices (`indices`).
3. It uploads `mesh.packedVertices` to the vertex buffer and `mesh.packedIndices` to the index buffer using `gl.bufferData`.
4. It constructs and returns a `SharedMeshBuffers` object, setting the vertex buffer for position, normal, and UV (as they are interleaved in this specific upload path).

### Releasing Shared Buffers
1. `releaseSharedBuffers` is called with `gl` and `mesh`.
2. It retrieves the buffers from the `shared` cache for the given context and mesh.
3. If buffers exist, the mesh entry is deleted from the cache, and all associated `WebGLBuffer` objects are deleted from the context using `gl.deleteBuffer`.

## Changing it
### Modifying Interleaved Layout Calculation
1. Update the `InterleavedLayout` interface definition if new attributes are needed.
2. Modify the calculation within `uploadPacked` to correctly map new attributes to the `interleaved` field of `SharedMeshBuffers`.
3. Ensure the corresponding shader expects the new attribute layout.

### Changing Buffer Sharing Logic
1. Modify the `shared` WeakMap structure or access patterns within `sharedMeshBuffers` if the caching key needs to change (e.g., from `MeshData` to a hash).
2. Update `hasSharedBuffers` if the check needs to incorporate additional state beyond the context and mesh object.

## Contracts & pitfalls
- The `shared` cache relies on the `MeshData` object reference remaining stable for the lifetime of the buffers on a context.
- `releaseSharedBuffers` must be called when a mesh is no longer rendered to prevent GPU memory leaks.
- `uploadPacked` assumes that `mesh.packedVertices` and `mesh.packedIndices` contain valid typed array data for buffer creation.
- The `interleaved` layout calculation in `uploadPacked` assumes `l.floats * 4` is the correct stride calculation based on the packed mesh layout.

## Configuration
No configuration.
