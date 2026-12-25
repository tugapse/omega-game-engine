# TerrainChunkRenderer (`src/terrain/terrain-chunk-renderer.ts`)

This file implements the rendering logic for a single terrain chunk, managing vertex and index buffer generation based on terrain height data and camera distance for Level of Detail (LOD) selection.

## Look here to
- How to force a terrain chunk refresh when its height data changes.
- Where to adjust the distance thresholds for LOD selection (`lodDistances`).
- How to modify the skirt depth applied to the chunk borders.
- Where to find the logic that selects the correct LOD based on camera position.
- How to ensure all associated WebGL buffers are cleaned up upon destruction.

## Not here
- The definition of terrain height data or grid structure: see [terrain/terrain-data.md].
- The specific geometry calculation for vertices: see [core/mesh.md].
- The definition of the terrain shader program: see [terrain/terrain-shader.md].

## How it works
### Initialization Flow
1. The `TerrainChunkRenderer` is constructed, initializing `positions`, `normals`, and `uvs` buffers based on the chunk's resolution using `ChunkMesh.vertexCount`.
2. `initializeShader` is called, which sets up all necessary buffers (position, normal, UV, and all LOD index buffers) and calls `refresh()` to perform an initial data upload.
3. `refresh()` checks if `chunk.holeVersion` differs from `builtHoles`; if so, `writeIndices()` is called, and `version` is incremented.
4. If not forced, `refresh()` checks if `chunk.heightVersion` differs from `builtVersion`; if so, `ChunkMesh.fillVertices` populates the vertex arrays, and the data is uploaded to the shader buffers.
5. `beforeRender()` is called, which first calls `refresh()`.
6. Inside `beforeRender()`, shader uniforms (`baseY`, `terrainMatrix`) are set using the chunk's parent transform.
7. The LOD is calculated by calling `ChunkMesh.chooseLod` using the distance from the camera to the chunk's bounding box (calculated via `distanceTo`) divided by a bias derived from `EngineQuality.scale`.
8. If the calculated LOD differs from `this.lod`, `this.lod` is updated, and `version` is incremented.
9. Finally, the shader's index buffer is set to `this.lodBuffers[this.lod]`.

### Index Buffer Generation Flow
1. `writeIndices()` iterates from $l=0$ to `TERRAIN_LODS - 1`.
2. For each LOD $l$, `ChunkMesh.indices` generates the index array, incorporating `this.chunk.holes`.
3. The index data is uploaded to the corresponding buffer in `this.lodBuffers[l]`, and `this.lodCounts[l]` is set to the length of the indices.

## Changing it
### Modifying LOD Distance Thresholds
1. Modify the `lodDistances` array property in `TerrainChunkRenderer`.
2. If the change affects how LOD is chosen, ensure `ChunkMesh.chooseLod` in [core/mesh.md] handles the new array structure correctly.

### Changing Index Buffer Generation Logic
1. Modify the `writeIndices` method in `TerrainChunkRenderer`.
2. If the hole calculation logic needs changing, update `this.chunk.holes` before calling `writeIndices()`, which relies on `ChunkMesh.indices` in [core/mesh.md].

## Contracts & pitfalls
- The renderer assumes `this.parent` exists when calculating world bounds or distance, otherwise, it defaults to 0 distance or returns false for bounds.
- Vertex buffer updates rely on `chunk.heightVersion` matching `builtVersion`; if this versioning is bypassed, vertex data will be stale.
- Index buffer updates rely on `chunk.holeVersion` matching `builtHoles`; if this versioning is bypassed, the wrong index count will be used.
- The `distanceTo` calculation assumes the terrain is not rotated (only scale and translation are considered for bounding box calculation).
- The `beforeRender` method relies on `Camera.mainCamera` being available to calculate LOD.

## Configuration
No configuration.
