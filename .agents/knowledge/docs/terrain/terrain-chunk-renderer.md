# TerrainChunkRenderer (`src/terrain/terrain-chunk-renderer.ts`)

This file manages the rendering pipeline for a single terrain chunk, responsible for generating and updating its vertex and index buffers based on terrain height and hole data.

## Look here to
- determine the correct Level of Detail (LOD) to use for rendering this chunk based on camera distance.
- understand when the vertex buffers must be regenerated (height changes) versus when the index buffers must be regenerated (hole changes).
- find out how the chunk's world-space bounds are calculated for culling purposes.
- modify the LOD distance thresholds (`lodDistances`) or the skirt depth (`skirtDepth`).

## Not here
- The definition of the terrain grid structure: defined in [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The specific geometry generation logic: handled by functions like `fillChunkVertices` and `chunkIndices` in [terrain/terrain-mesh.md](/src/terrain/terrain-mesh.md).
- The camera's world position: accessed via [entities/camera.ts](/src/entities/camera.ts).

## How it works
### Initialization
1. The `TerrainChunkRenderer` constructor initializes `Float32Array` buffers for positions, normals, and UVs based on the chunk's resolution.
2. `initializeShader` sets up the necessary WebGL buffers (position, normal, UV, and multiple index buffers for each LOD level) and calls `refresh()` to build initial geometry.

### Geometry Refresh (`refresh`)
1. If `force` is true or if `this.builtHoles` does not match `this.chunk.holeVersion`, `writeIndices()` is called, which generates and uploads index buffers for all LODs, updating `this.builtHoles`.
2. If `force` is false and `this.builtVersion` matches `this.chunk.heightVersion`, the function exits early.
3. If geometry needs updating, `fillChunkVertices` generates the vertex data using the `TerrainGrid` and `TerrainChunkData`.
4. The vertex data is uploaded to the shader's position, normal, and UV buffers using `gl.DYNAMIC_DRAW`.
5. `this.builtVersion` and `this.version` are incremented.

### Rendering Preparation (`beforeRender`)
1. `this.refresh()` is called to ensure geometry is up-to-date.
2. Shader parameters (`baseY`, `terrainMatrix`) are set based on the chunk's parent transform.
3. The LOD is calculated by comparing the distance to the camera (adjusted by `EngineQuality.scale(1, 'terrainLodBias')`) against `this.lodDistances` using `chooseLod`.
4. If the calculated LOD differs from `this.lod`, `this.lod` is updated, and `this.version` is incremented.
5. The correct index buffer for the determined LOD is assigned to `this.shader.buffers.indices`.

### Distance Calculation (`distanceTo`)
1. The function calculates the distance from a world point to the chunk's bounding box in world space, assuming the terrain is not rotated.

## Changing it
### Adjusting LOD Selection Criteria
1. Modify the `lodDistances` array in `TerrainChunkRenderer` to change the distance thresholds for LOD switching.
2. If the LOD bias needs to be controlled differently, modify the call to `EngineQuality.scale(1, 'terrainLodBias')` within `beforeRender`.

### Modifying Geometry Update Triggers
1. To force a vertex buffer rebuild regardless of height changes, set `force = true` when calling `refresh()`.
2. To force an index buffer rebuild regardless of hole changes, modify the condition in `refresh` to ignore `this.builtHoles !== this.chunk.holeVersion`.

## Contracts & pitfalls
- The vertex buffers are written directly from the chunk's heights and are not derived from `MeshData`.
- Index buffers are regenerated only when `this.chunk.holeVersion` changes, while vertex buffers are regenerated when `this.chunk.heightVersion` changes.
- `distanceTo` assumes the terrain is not rotated (only scale and translation) when calculating the world-space bounding box for LOD selection.
- `this.lod` must be updated and `this.version` incremented if the LOD changes in `beforeRender` to ensure subsequent rendering uses the correct index buffer.

## Configuration
No configuration.
