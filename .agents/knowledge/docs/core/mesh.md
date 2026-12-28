# MeshData (`src/core/mesh.ts`)

This file defines `MeshData`, the core class for storing and manipulating geometric mesh data such as vertices, normals, and UV coordinates, and `Mesh`, which acts as a reference wrapper around `MeshData`.

## Look here to
- How to force the mesh to use flat shading instead of smooth shading when calculating normals?
- Where is the logic to calculate tangents and bitangents for a mesh?
- How do I create a new `MeshData` instance from raw vertex, normal, UV, and index arrays?
- What is the difference between `calculateNormals()` with `flat=true` versus `flat=false`?
- How can I get the bounding box or bounding sphere for the mesh geometry?
- How is the `Mesh` wrapper serialized/deserialized from JSON?

## Not here
- The definition of `vec2` or `vec3` types: provided by `gl-matrix`.
- The structure of the serialized data: defined in `interfaces/json-serialized-data.md`.
- The interface contract for mesh data: defined in `interfaces/meshData.md`.

## How it works
### Instantiating MeshData
1. Call `MeshData.instanciate(vertices, normals, uvs, indices)` to create a new `MeshData` object, ensuring `vertices` is initialized even if null.

### Calculating Normals (Smooth Shading Default)
1. Iterate over mesh indices in steps of 3 to process each triangle.
2. For each triangle, calculate the face normal using the cross product of two edges derived from the vertices.
3. Accumulate this face normal into `vertexNormalSums` and increment `vertexNormalCounts` for the three vertices of the triangle.
4. After iterating all triangles, loop through all vertices, calculating the final normal by dividing the accumulated sum by the count.

### Calculating Normals (Flat Shading)
1. If `flat` is true, initialize new arrays (`flatVertices`, `flatNormals`, etc.).
2. Iterate over mesh indices in steps of 3.
3. For each triangle, calculate the face normal.
4. Instead of accumulating, push the three vertices, the face normal (three times), and the triangle indices (relative to the new vertex count) into the flat arrays.
5. Replace the instance's `vertices`, `normals`, `uvs`, and `indices` with these newly generated flat arrays.

### Calculating Tangents and Bitangents
1. Check for the presence of `indices`, `uvs`, and `normals`.
2. Iterate over mesh indices in steps of 3.
3. Calculate the tangent and bitangent for the triangle using the vertex positions and UV differences.
4. Accumulate these calculated vectors into `tangents` and `bitangents` arrays based on the triangle's vertex indices.
5. After accumulation, iterate over all vertices: project the tangent onto the normal (Gram-Schmidt process) and normalize it.
6. Calculate the bitangent using the cross product of the normal and the newly calculated tangent, and normalize it.

### Bounding Box/Sphere Calculation
1. `getBoundingBox(vertices)`: Initializes min/max using the first vertex and iterates through all vertices to find the extrema.
2. `getBoundingSphere(vertices)`: Calculates the centroid of all vertices, then iterates to find the maximum distance (radius) from the centroid to any vertex.

## Changing it
### Changing Normal Calculation Logic
1. Modify the `calculateNormals` method to alter how `vertexNormalSums` or the flat array construction is performed.
2. If changing the default behavior, ensure the `flatShading` property update logic is correct.

### Modifying Tangent Calculation Dependencies
1. If the tangent calculation needs to rely on data not present in `vertices`, `normals`, or `uvs`, update the checks in `calculateTangentsAndBitangents`.
2. If the tangent calculation needs to use a different mathematical approach, modify the vector math operations within the loop.

## Contracts & pitfalls
- `calculateNormals()` requires `this.vertices` to be non-empty; otherwise, it issues a warning and returns.
- `calculateTangentsAndBitangents()` requires `this.indices`, `this.uvs`, and `this.normals` to be non-empty; otherwise, it issues a warning and returns.
- When calculating flat normals, the mesh data is entirely replaced (vertices, normals, indices), and `tangents` and `bitangents` are explicitly set to `undefined`.
- The `Mesh` wrapper relies on `MeshData` being correctly initialized before calling `toJsonObject()` or `fromJson()`.

## Configuration
No configuration.
