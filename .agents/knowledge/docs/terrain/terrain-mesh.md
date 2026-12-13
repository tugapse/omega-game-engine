# Terrain Mesh (`src/terrain/terrain-mesh.ts`)

This file defines the geometric data structures and functions necessary to generate the mesh representation (vertices and indices) for a terrain chunk, including handling Level of Detail (LOD) and collision geometry.

## Look here to
- determine the vertex count for a terrain chunk of resolution N
- generate the triangle indices for a chunk at a specific LOD, respecting holes
- calculate the collision mesh for a chunk based on its height data
- implement the LOD selection logic based on camera distance
- understand how the skirt geometry is derived from the grid vertices

## Not here
- The definition of `TerrainChunkData` or `TerrainGrid` structures ([./terrain-data.md]).
- The global terrain indexing or chunk management logic ([index.md]).

## How it works
### Calculating Chunk Vertex Count
1. Call `chunkVertexCount(n)` to calculate the total vertices, which is the sum of grid vertices $((n+1)^2)$ and skirt vertices $(4(n+1))$.

### Generating Chunk Indices (Mesh Geometry)
1. Call `chunkIndices(n, lod, holes)` to generate the triangle indices.
2. Determine the sampling step size `st` based on the requested `lod` ($\min(2^{lod}, n)$).
3. If `holes` are provided, iterate over the cells to determine which cells are "open" (i.e., not entirely contained within a hole).
4. Calculate the total size of the output array based on open cells and skirt openness.
5. Iterate over the grid cells, and if a cell is open, generate the two triangles forming its quad, adding them to the output array.
6. Iterate over the four sides (0 to 3) of the chunk. For each side, iterate over the vertices along that edge. If the adjacent cell is open, generate the four triangles connecting the grid vertex to the corresponding skirt vertices.

### Generating Collision Mesh
1. Call `chunkCollisionMesh(c)` using the chunk data `c`.
2. Initialize the `vertices` array for the chunk's local space.
3. Iterate over all grid points $(i, j)$ from $(0, 0)$ to $(n, n)$.
4. Calculate the vertex position using spacing $s$ and height $c.heights[v]$.
5. Iterate over all internal cells $(i, j)$ from $(0, n-1)$ to $(n-1, n-1)$.
6. If `c.isHole(i, j)` is false, push the indices for the two triangles forming the cell quad into the `indices` array.

### Filling Chunk Vertices (Rendering Data)
1. Call `fillChunkVertices(grid, c, skirtDepth, positions, normals, uvs)` to populate rendering buffers.
2. Iterate over the grid points $(i, j)$ from $(0, 0)$ to $(n, n)$.
3. Set the position, calculate the normal using `grid.vertexNormal`, and set the UV coordinates for the grid vertices.
4. Iterate over the four sides (0 to 3). For each side, iterate over the edge vertices $k$.
5. For each edge vertex, copy the position, normal, and UVs from the corresponding grid vertex to the skirt vertex, adjusting the Y position by `-skirtDepth`.

### Choosing LOD
1. Call `chooseLod(distance, distances)` to select the appropriate LOD.
2. Iterate through the `distances` array. If the input `distance` is less than the threshold at index $l$, return $l$.
3. If the distance exceeds all thresholds, return $\min(\text{distances.length}, \text{TERRAIN\_LODS} - 1)$.

## Changing it
### Adjusting LOD Thresholds
1. Modify the `distances` array passed to `chooseLod` to change the distance breakpoints for LOD selection.
2. If the LOD calculation needs to be more granular, adjust `TERRAIN_LODS` constant.

### Changing Skirt Depth
1. Modify the `skirtDepth` parameter passed to `fillChunkVertices` to change how far below the border the skirt hangs.

### Modifying Hole Detection Logic
1. Change the logic inside `chunkIndices` where `all` is calculated to alter how a cell is deemed "open" based on the `holes` mask.
2. If the definition of a hole changes, ensure the logic for calculating `skirtOpen` is updated accordingly.

## Contracts & pitfalls
- The skirt geometry relies on the grid vertices being correctly positioned and having normals calculated via `grid.vertexNormal` before `fillChunkVertices` is called.
- `chunkIndices` assumes that the input `holes` array corresponds to the $N \times N$ cells of the chunk.
- The skirt triangles in `chunkIndices` are generated assuming the adjacent cell is open; if the adjacency logic is flawed, cracks may appear.
- `chunkCollisionMesh` explicitly excludes edge geometry, relying on adjacent chunks to provide collision data for the borders.

## Configuration
No configuration.
