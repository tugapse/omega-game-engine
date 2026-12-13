# MeshData (`src/core/mesh.ts`)

This file defines `MeshData`, the core structure holding vertex positions, normals, UVs, and indices for geometric rendering, and `Mesh`, a wrapper class referencing this data.

## Look here to
- How to force recalculation of smooth normals and indices for a mesh?
- Where is the logic to calculate the axis-aligned bounding box for a set of vertices?
- How do I ensure tangents and bitangents are correctly computed for normal mapping?
- What is the difference between `MeshData` and `Mesh`?
- How can I invert the direction of all normals in the mesh data?

## Not here
- The definition of `JsonSerializable` or `IMeshData` is in ([interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md)) and ([interfaces/meshData.md](/interfaces/meshData.md)).
- The specific implementation of vector math operations (e.g., `vec3.sub`) is handled by `gl-matrix`.

## How it works
### Instantiating MeshData
1. Call `MeshData.instanciate(vertices, normals, uvs, indices)` to create a new `MeshData` instance, providing optional arrays for geometry data.

### Calculating Normals
1. Call `calculateNormals()` on a `MeshData` instance.
2. If vertices exist, initialize `this.normals` and tracking arrays (`vertexNormalSums`, `vertexNormalCounts`).
3. Iterate over triangles defined by `this.indices` (stepping by 3).
4. For each triangle, calculate the `faceNormal` using the cross product of two edges derived from vertex positions.
5. Accumulate the `faceNormal` into `vertexNormalSums` and increment `vertexNormalCounts` for the three vertices of the triangle.
6. After iterating all triangles, iterate over all vertices: calculate the average normal by scaling `vertexNormalSums` by `1 / count` and normalizing the result, storing it in `this.normals`.

### Calculating Bounding Box
1. Call `MeshData.getBoundingBox(vertices)` passing an array of `vec3` vertices.
2. Initialize min/max bounds using the first vertex.
3. Iterate through all provided vertices, updating the running minimum and maximum for X, Y, and Z coordinates.
4. Return a new `BoundingBox` instance.

### Calculating Bounding Sphere
1. Call `MeshData.getBoundingSphere(vertices)` passing an array of `vec3` vertices.
2. Calculate the centroid of the vertices by summing all coordinates and dividing by the vertex count.
3. Iterate through all vertices, calculating the squared distance from the centroid.
4. Track the maximum squared distance found.
5. Return a new `BoundingSphere` instance using the centroid and the square root of the maximum squared distance.

### Calculating Tangents and Bitangents
1. Call `calculateTangentsAndBitangents()` on a `MeshData` instance, ensuring `indices`, `uvs`, and `normals` are populated.
2. Initialize `tangents` and `bitangents` arrays for all vertices.
3. Iterate over triangles defined by `this.indices`.
4. For each triangle, calculate the tangent and bitangent vectors based on vertex positions and corresponding UV differences.
5. Accumulate these calculated vectors into the respective vertex arrays (`tangents`, `bitangents`).
6. After accumulating, iterate over all vertices: adjust the tangent vector using the normal (`vec3.scaleAndAdd`) and normalize it.
7. Calculate the bitangent using the cross product of the normal and the adjusted tangent (`vec3.cross`).
8. Assign the final accumulated and adjusted vectors to `this.tangents` and `this.bitangents`.

## Changing it
### Modifying Normal Calculation Logic
1. Adjust the logic within `calculateNormals()` if the averaging method needs to change (e.g., weighted averaging).
2. If the fallback for zero-count vertices needs to change, modify the `else` block in the final loop of `calculateNormals()`.

### Changing Bounding Sphere Calculation
1. Modify `MeshData.getBoundingSphere()` if the center point should not be the centroid (e.g., using the minimum/maximum extent).
2. If the sphere calculation should fail gracefully for non-empty meshes, adjust the initial check in `getBoundingSphere()`.

### Altering Tangent/Bitangent Derivation
1. Modify the calculation of `f` within `calculateTangentsAndBitangents()` if the division by zero handling needs refinement (currently uses `EPSILON`).
2. Change the vector math operations used in the tangent/bitangent calculation loops if a different derivation formula is required.

## Contracts & pitfalls
- `calculateNormals()` relies on `this.indices` being present and valid triangles being defined. If indices are invalid, triangles are skipped with a warning.
- `calculateTangentsAndBitangents()` requires `this.indices`, `this.uvs`, and `this.normals` to be non-empty; otherwise, it issues warnings and returns without modification.
- `Mesh` relies on `MeshData` being correctly initialized via `new MeshData([])` during deserialization (`fromJson`).
- `providedNormals` flag dictates whether the renderer uses calculated or imported normals; this flag must be set correctly upon loading external models.

## Configuration
No configuration.
