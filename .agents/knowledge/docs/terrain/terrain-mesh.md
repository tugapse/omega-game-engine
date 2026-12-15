# Terrain Mesh (`src/terrain/terrain-mesh.ts`)

This file calculates the vertex counts, triangle indices, and fills the geometric data (positions, normals, UVs) for terrain chunks, handling Level of Detail (LOD) and mesh holes.

## Look here to
- determine the total vertex count for a terrain chunk given its resolution `N`.
- generate the triangle indices for a chunk mesh at a specific LOD, accounting for holes.
- implement the logic for generating the collision mesh from chunk height data, excluding holes.
- understand how vertex positions and normals are calculated and filled for rendering, including skirt generation.
- find the function that selects the appropriate LOD level based on camera distance and distance thresholds.

## Not here
- The definition of terrain chunk data structures (`TerrainChunkData`, `TerrainGrid`): found in `./terrain-data`.
- The global terrain grid structure used for normal lookups: referenced as `TerrainGrid`.

## How it works
### Calculating Chunk Vertex Count
1. Call `chunkVertexCount(n)` to return the total number of vertices, which is calculated as `(n + 1) * (n + 1) + 4 * (n + 1)`.

### Generating Chunk Indices (Mesh Triangles)
1. Call `chunkIndices(n, lod, holes)` to generate the triangle indices.
2. Determine the effective step size `st` based on `lod` (`Math.min(1 << lod, n)`).
3. If `holes` are provided, iterate over cells to determine an `open` mask, calculating `holeCount` and identifying cells that are fully open.
4. Initialize the output array `out` based on the number of non-hole cells and skirt segments.
5. Iterate over the grid in steps of `st` (`for j... for i...`). If a cell is not open, calculate and add the two triangles forming the quad to `out`.
6. Iterate over the four sides (`for side = 0 to 3`). For each side, iterate along the edge in steps of `st`. If the adjacent cell is open, skip; otherwise, calculate and add the four triangles forming the skirt wall to `out`.

### Generating Collision Mesh
1. Call `chunkCollisionMesh(c)` to generate the collision geometry.
2. Initialize the `vertices` array by iterating over all grid points $(i, j)$ from $(0, 0)$ to $(n, n)$. For each point, set its position $(x, y, z)$ using chunk spacing $s$ and height $c.heights[v]$.
3. Initialize the `indices` array by iterating over all cells $(i, j)$ from $(0, 0)$ to $(n-1, n-1)$. If `c.isHole(i, j)` is false, push the indices for the two triangles forming the cell quad.

### Filling Chunk Vertices (Rendering Mesh)
1. Call `fillChunkVertices(grid, c, skirtDepth, positions, normals, uvs)` to populate rendering buffers.
2. First, iterate over all grid points $(i, j)$ from $(0, 0)$ to $(n, n)$. Set the position $(x, y, z)$ using chunk spacing $s$ and $c.heights[v]$. Query the global `grid` using `grid.vertexNormal()` to set the normal, and set the UV coordinates $(u, v)$ based on normalized grid position.
3. Second, iterate over the four sides (`for side = 0 to 3`). For each side, iterate along the edge points $k$. Determine the corresponding grid point $(i, j)$ using `skirtSource`. Set the skirt vertex's position, normal, and UVs by copying the values from the corresponding grid vertex, but setting the Y position to be lowered by `skirtDepth`.

### Choosing LOD
1. Call `chooseLod(distance, distances)` to select the appropriate LOD.
2. Iterate through the `distances` array. If the input `distance` is less than the threshold `distances[l]`, return the index `l`.
3. If the distance exceeds all thresholds, return the minimum of the array length and `TERRAIN_LODS - 1`.

## Changing it
### Adjusting Skirt Depth
1. Modify the `skirtDepth` parameter passed into `fillChunkVertices`.
2. Ensure that any caller of `fillChunkVertices` is updated to provide the new depth value.

### Changing LOD Calculation Logic
1. Modify the comparison logic within `chooseLod` if the distance thresholding needs to change.
2. If the maximum LOD level needs to change, update the constant `TERRAIN_LODS`.

## Contracts & pitfalls
- `chunkIndices` assumes that if `holes` is provided, the `holes` array size is $N^2$ where $N$ is the resolution, and values of 1 indicate an open cell.
- The skirt generation in `chunkIndices` relies on `skirtSource` correctly mapping side/index to grid coordinates.
- `fillChunkVertices` assumes that `grid.vertexNormal(gi0 + i, gj0 + j, nrm as any)` successfully retrieves a valid normal vector for the given global coordinates.
- The collision mesh generation (`chunkCollisionMesh`) explicitly excludes edges, relying on adjacent chunks to provide collision geometry for those shared borders.

## Configuration
No configuration.
