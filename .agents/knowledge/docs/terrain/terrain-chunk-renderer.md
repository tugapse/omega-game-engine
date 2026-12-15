# TerrainChunkRenderer (`src/terrain/terrain-chunk-renderer.ts`)

This file implements the rendering logic for a single terrain chunk, managing vertex and index buffer generation based on terrain height data and camera distance for Level of Detail (LOD) selection.

## Look here to
- How to update the LOD selection logic based on camera distance?
- Where to modify the skirt depth for terrain chunk rendering?
- How to force a terrain chunk to regenerate its mesh buffers?
- What triggers the regeneration of the index buffers when holes change?
- How to adjust the terrain LOD bias used in rendering?

## Not here
- The definition of terrain height data: found in [terrain/terrain-data.md].
- The core mesh structure and serialization: found in [core/mesh.md].
- The definition of the camera entity: found in [entities/camera.ts](/entities/camera.ts.md).

## How it works
### Initialization
1. The `TerrainChunkRenderer` is constructed, initializing `positions`, `normals`, and `uvs` arrays based on `chunkVertexCount(chunk.resolution)`.
2. `initializeShader` is called, which creates necessary WebGL buffers (position, normal, UV, and all LOD index buffers) and calls `refresh()`.

### Mesh Update Flow (Refresh)
1. `refresh(force)` checks if `force` is true or if `this.builtHoles !== this.chunk.holeVersion`. If true, `writeIndices()` is called, and `this.version` increments.
2. If not forced and `this.builtVersion === this.chunk.heightVersion`, the function returns early.
3. `fillChunkVertices` is called to populate `this.positions`, `this.normals`, and `this.uvs` using `this.grid`, `this.chunk`, and `this.skirtDepth`.
4. Vertex data is uploaded to the shader buffers using `gl.DYNAMIC_DRAW`.
5. `this.bounds` is updated via `this.chunk.heightBounds()`, and `this.builtVersion` is set to `this.chunk.heightVersion`.
6. `this.version` increments.

### Rendering Flow (Before Render)
1. `beforeRender()` first calls `this.refresh()` to ensure data is current.
2. It sets `this.shader.baseY` and `this.shader.terrainMatrix` based on the parent's transform.
3. The LOD is calculated using `chooseLod(this.distanceTo(Camera.mainCamera?.transform.worldPosition) / bias, this.lodDistances)`, where `bias` is derived from `EngineQuality.scale(1, 'terrainLodBias')`.
4. If the calculated LOD differs from `this.lod`, `this.lod` is updated, and `this.version` increments.
5. The correct index buffer (`this.lodBuffers[this.lod]`) is assigned to `this.shader.buffers.indices`.

### Distance Calculation Flow
1. `distanceTo(point)` calculates the distance from the input `point` to the chunk's world-space bounding box, using the parent's model matrix and chunk size.

## Changing it
### Modifying LOD Distances
1. Change the values in the `lodDistances` public property.
2. Ensure that any systems relying on the LOD selection logic (e.g., camera culling) are aware of the new thresholds.

### Adjusting Skirt Depth
1. Modify the `skirtDepth` public property.
2. This change requires the `refresh()` method to be called to regenerate vertex buffers using the new depth value in `fillChunkVertices`.

## Contracts & pitfalls
- The index buffers are regenerated only when `this.chunk.holeVersion` changes, not just when heights change.
- Vertex buffers are regenerated only when `this.chunk.heightVersion` changes (unless `force=true` is passed to `refresh`).
- The `distanceTo` calculation assumes the terrain is not rotated (only scale and translation are considered for bounding box projection).
- The renderer relies on `Camera.mainCamera` existing when `beforeRender` is called to calculate LOD.

## Configuration
No configuration.
