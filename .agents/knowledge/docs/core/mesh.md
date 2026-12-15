# MeshData and Mesh (`src/core/mesh.ts`)

This file defines `MeshData`, the core structure holding vertex, normal, UV, and index data for a geometric mesh, and `Mesh`, a wrapper class referencing this data.

## Look here to
- How to calculate smooth normals and indices for a mesh defined only by vertices.
- Where to find the bounding box or bounding sphere for a set of mesh vertices.
- How to calculate tangent and bitangent vectors for a mesh given its geometry and UVs.
- How to serialize or deserialize the full mesh data structure.
- What flags (`providedNormals`, `sharesBuffers`) control rendering behavior for the mesh data.

## Not here
- The definition of `vec2` or `vec3` types (from `gl-matrix`).
- The implementation details of `JsonSerializable` or `JsonSerializedData` ([interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md)).
- The interface definition for mesh data ([interfaces/meshData.md](/interfaces/meshData.md)).

## How it works
### Instantiating MeshData
1. Call `MeshData.instanciate(vertices, normals, uvs, indices)` to create a new `MeshData` instance, defaulting missing arrays.
2. The constructor initializes the instance with the provided arrays.

### Calculating Normals
1. Check if `this.vertices.length` is zero; if so, issue a warning and exit.
2. Initialize `this.normals` array to match the number of vertices.
3. Iterate over `this.indices` in steps of 3 (triangles).
4. For each triangle, calculate the face normal using `vec3.cross` on edge vectors derived from vertex positions.
5. Accumulate the face normal into `vertexNormalSums` and increment `vertexNormalCounts` for the three vertices of the triangle.
6. Iterate through all vertices: if `count > 0`, calculate the average normal by scaling `vertexNormalSums` by `1 / count` and normalizing the result into `this.normals[i]`. Otherwise, set the normal to zero.

### Calculating Bounding Box
1. Check if `vertices.length` is zero; if so, return `null`.
2. Initialize min/max coordinates using the first vertex.
3. Iterate over all vertices, updating `min_x/max_x`, `min_y/max_y`, and `min_z/max_z` using `Math.min`/`Math.max`.
4. Return a new `BoundingBox` instance.

### Calculating Bounding Sphere
1. Check if `vertices.length` is zero; if so, return `null`.
2. Calculate the centroid by summing all vertex coordinates and dividing by `numVertices`.
3. Iterate over all vertices, calculating the squared distance from the centroid.
4. Track the maximum squared distance (`max_radius_squared`).
5. Return a new `BoundingSphere` instance using the centroid and the square root of `max_radius_squared`.

### Calculating Tangents and Bitangents
1. Validate that `this.indices`, `this.uvs`, and `this.normals` are non-empty.
2. Initialize `tangents` and `bitangents` arrays for all vertices.
3. Iterate over `this.indices` in steps of 3.
4. For each triangle, calculate the edge vectors (P2-P1, P3-P1) and UV deltas (UV2-UV1, UV3-UV1).
5. Calculate the denominator (`denom`) based on UV deltas. If `denom` is near zero, set a scaling factor `f` to 0.0.
6. Calculate the tangent and bitangent vectors using the cross-product derived formulas involving edge vectors and UV deltas.
7. Accumulate these calculated vectors into the respective vertex arrays (`tangents[i1]`, etc.).
8. After the loop, iterate through all vertices:
    a. Adjust the tangent: `t = t + n * (-dot(n, t))`, then normalize `t`.
    b. Calculate the bitangent: `b = cross(n, t)`, then normalize `b`.
9. Assign the final accumulated and adjusted arrays to `this.tangents` and `this.bitangents`.

### Mesh Serialization/Deserialization
1. `toJsonObject()`: Merges base serialization with `uuid`, `vertices`, `normals`, `uvs`, `indices`, `tangents`, and `bitangents`.
2. `fromJson()`: Overrides base deserialization, explicitly setting `vertices`, `normals`, `uvs`, `indices`, `tangents`, and `bitangents` from the input object.

## Changing it
### Modifying Normal Calculation Logic
1. Modify the loop structure within `calculateNormals()` to change how face normals are computed (e.g., using a different cross-product order).
2. If the calculation relies on a specific vertex ordering, ensure that any upstream process feeding data into `MeshData.instanciate` respects that ordering.

### Changing Bounding Sphere Calculation Method
1. Replace the centroid calculation in `getBoundingSphere()` with an alternative method (e.g., using the center of the AABB).
2. Ensure the new method still returns a `BoundingSphere` instance compatible with the expected interface.

### Implementing Tangent Calculation for Non-Indexed Meshes
1. Add a check in `calculateTangentsAndBitangents()` to handle cases where `this.indices` is missing but vertices/UVs exist.
2. Define a fallback calculation path for tangents/bitangents that does not rely on triangle winding.

## Contracts & pitfalls
- `calculateNormals()` assumes that if `this.indices` is present, it contains triplets of valid indices corresponding to `this.vertices`. Invalid indices cause a warning and skip the triangle.
- `calculateTangentsAndBitangents()` requires that `this.normals` are already calculated and normalized before calling it, as it uses them in the final adjustment step.
- `getBoundingBox` and `getBoundingSphere` rely solely on `this.vertices`; they do not use normals or UVs.
- `sharesBuffers` flag dictates rendering behavior; changing this flag implies a change in how the mesh is managed by the rendering pipeline, which is external to this class.

## Configuration
No configuration.
