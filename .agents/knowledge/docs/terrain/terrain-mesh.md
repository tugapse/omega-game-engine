# ChunkMesh (`src/terrain/terrain-mesh.ts`)

This file defines the structure and methods for generating the mesh data (vertices, indices, normals, UVs) for a terrain chunk, including handling Level of Detail (LOD) and collision geometry.

## Look here to
- determine the correct LOD level for a chunk based on camera distance
- generate the triangle indices for a chunk mesh, accounting for holes
- generate the collision mesh geometry for a chunk based on its height data
- calculate the total vertex count for a chunk mesh given its resolution
- implement the skirt geometry for hiding cracks between LOD chunks

## Not here
- The definition of terrain chunk data or grid structures ([./terrain-data.md]).
- The global terrain grid structure used for normal lookups ([TerrainGrid]).

## How it works
### Generating Mesh Indices (LOD and Holes)
1. `ChunkMesh.indices(n, lod, holes)` calculates the mesh indices.
2. It first determines the effective cell size (`st`) based on `lod` and calculates the number of cells (`cells`).
3. If `holes` are provided, it iterates over all cells to create an `open` mask, determining which cells are completely open (1) or contain holes (0).
4. It calculates `skirtOpen` by checking the border cells in the `open` mask.
5. It iterates over the grid cells, adding triangles to the output array (`out`) only if the cell is not marked as a hole in the `open` mask.
6. It then iterates over the four sides of the chunk, adding skirt triangles if the adjacent cell is marked as open in the `open` mask.

### Generating Collision Mesh
1. `ChunkMesh.collision(c)` constructs the collision geometry.
2. It iterates over the grid points (i, j) of the chunk, calculating vertex positions (x, y, z) using chunk spacing (`s`) and height data (`c.heights`).
3. It iterates over the grid cells (i, j), and if `c.isHole(i, j)` is false, it pushes the indices for the two triangles forming the cell quad.

### Filling Vertices and Normals
1. `ChunkMesh.fillVertices(...)` populates the vertex, normal, and UV arrays.
2. It iterates over the grid points (i, j), setting positions based on chunk spacing and height, and queries the global `grid` for vertex normals.
3. It then iterates over the four sides, calculating the skirt vertices by referencing the grid vertex coordinates and applying a vertical offset (`skirtDepth`) to the Y position.

### Choosing LOD
1. `ChunkMesh.chooseLod(distance, distances)` iterates through the provided `distances` array.
2. It returns the index `l` immediately if `distance` is less than `distances[l]`.
3. If the distance exceeds all thresholds, it returns the minimum of the array length or `TERRAIN_LODS - 1`.

## Changing it
### Adjusting LOD Calculation Thresholds
1. Modify the `distances` array passed to `ChunkMesh.chooseLod` to change when LOD transitions occur.
2. If the maximum LOD level needs changing, update `TERRAIN_LODS` constant.

### Modifying Skirt Depth
1. Change the `skirtDepth` parameter passed to `ChunkMesh.fillVertices` to alter how far the skirt hangs below the border.

## Contracts & pitfalls
- The skirt geometry relies on the assumption that the grid vertex coordinates are correctly calculated and available in the `positions` array for the corresponding grid point `g`.
- `ChunkMesh.indices` assumes that if a cell is marked as a hole, it should be entirely excluded from the mesh generation for that LOD level.
- `ChunkMesh.fillVertices` relies on `grid.vertexNormal` correctly providing smooth normals across chunk borders.
- The vertex indexing for the skirt in `ChunkMesh.indices` depends on the specific definition of `skirtSource` mapping side/k to grid coordinates.

## Configuration
No configuration.
