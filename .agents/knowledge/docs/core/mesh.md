# MeshData (`src/core/mesh.ts`)

This file defines `MeshData`, the core class for holding geometric data like vertices, normals, and UVs, and `Mesh`, a wrapper class that references this data.

## Look here to
- How to calculate smooth vs. flat normals for a mesh?
- Where to find the bounding box or bounding sphere for a mesh based on its vertices?
- How to ensure tangents and bitangents are correctly calculated for a mesh?
- How to serialize or deserialize the geometric data structure?
- What properties control rendering behavior like `flatShading` or `sharesBuffers`?

## Not here
- The overall system routing or component registration: see [index.md](/index.md).
- The definition of the interface for mesh data: see [interfaces/meshData.md](/interfaces/meshData.md).
- The structure of the serialized data container: see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).

## How it works
### Instantiating MeshData
1. Call `MeshData.instanciate()` providing optional arrays for vertices, normals, UVs, and indices.
2. The constructor initializes the instance with the provided arrays.

### Calculating Normals (Smooth vs. Flat)
1. If `flatShading` is true, the code iterates over triangles, creating new vertices/indices for each face to generate crisp per-face normals, overwriting the mesh data.
2. If `flatShading` is false (default/smooth), the code iterates over triangles, calculates the face normal, and accumulates these normals onto the corresponding vertices in `vertexNormalSums` and `vertexNormalCounts`.
3. Finally, the vertex normals are normalized by dividing the sum by the count.

### Calculating Tangents and Bitangents
1. The method first validates the presence of indices, UVs, and normals.
2. It iterates through triangles, calculating the tangent and bitangent for each face using vertex positions and UV differences.
3. These face-derived vectors are summed up per vertex in `tangents` and `bitangents` arrays.
4. A final loop adjusts the accumulated tangents by projecting them onto the normal vector and normalizes the results.

### Serialization/Deserialization
1. `toJsonObject()` gathers all mesh properties (`vertices`, `normals`, `uvs`, etc.) and returns them wrapped in a `JsonSerializedData` object.
2. `fromJson()` populates the instance properties by reading the corresponding fields from the input `JsonSerializedData`.

## Changing it
### Modifying Flat Shading Logic
1. Change the logic inside `calculateNormals()` where `if (flat)` block executes to alter how vertices are duplicated and normals are assigned per face.
2. Ensure that if `flatShading` is changed, any downstream consumers relying on smooth shading are updated or warned.

### Altering Bounding Volume Calculation
1. Modify `getBoundingBox()` or `getBoundingSphere()` to incorporate other mesh attributes (e.g., colors) into the spatial calculation.
2. If changing the calculation method, verify that the resulting `BoundingBox` or `BoundingSphere` is correctly passed to consumers.

## Contracts & pitfalls
- `calculateNormals()` requires `vertices` to be non-empty; otherwise, it issues a warning and returns.
- `calculateTangentsAndBitangents()` requires `indices`, `uvs`, and `normals` to be non-empty arrays.
- When `flatShading` is true, the mesh data is fundamentally altered (vertices/indices are expanded), which affects the `indexCount`.
- `calculateTangentsAndBitangents()` relies on the input `normals` being correctly calculated or provided, as it uses them for projection.
- `Mesh` relies on `MeshData` being correctly initialized via `new MeshData([])` before calling `fromJson`.

## Configuration
No configuration.
