# IMeshData (`interfaces/meshData.ts`)

This interface defines the required structure and methods for geometric mesh data, including vertex positions, normals, UVs, and optional tangent/bitangent vectors.

## Look here to
- What structure must be present for mesh data to be considered valid?
- How do I implement mesh data that supports normal mapping (tangents/bitangents)?
- Where is the method to recalculate smooth normals for a mesh?
- How can I modify the mesh data structure to include more attributes?

## Not here
- Implementation details of JSON serialization: defined in [core/json-serializable.md](/core/json-serializable.md).
- Vector math utilities: provided by `gl-matrix` imports (`vec2`, `vec3`).

## How it works
### Defining Mesh Structure
The interface `IMeshData` defines the required fields: `vertices` (vec3[]), `normals` (vec3[]), `uvs` (vec2[]), and `indices` (number[]). It optionally includes `tangents` and `bitangents` (vec3[]). It requires a unique `uuid` (string).

### Normal Calculation Flow
To calculate smooth normals, one calls `calculateNormals(flat?: boolean)` on an instance of `IMeshData`. This method modifies the `normals` array in place.

### Tangent/Bitangent Calculation Flow
To compute tangents and bitangents, one calls `calculateTangentsAndBitangents()` on an instance of `IMeshData`. This method populates the optional `tangents` and `bitangents` fields.

### Normal Inversion Flow
To flip the direction of all normals, one calls `invertNormals()` on an instance of `IMeshData`, modifying the `normals` array in place.

## Changing it
### Adding a new required mesh attribute
1. Add the new field (e.g., `colors: vec3[]`) to the `IMeshData` interface definition.
2. Ensure any consuming code that reads `IMeshData` is updated to handle the new field.
3. If the new attribute requires calculation, implement the necessary logic in the appropriate method or add a new one.

### Modifying normal calculation behavior
1. Change the signature or logic within the `calculateNormals(flat?: boolean): void` method implementation.
2. Verify that the `flat` boolean parameter correctly controls the calculation path as intended.

## Contracts & pitfalls
- `IMeshData` must implement `JsonSerializable` from [core/json-serializable.md](/core/json-serializable.md).
- `vertices`, `normals`, and `uvs` must contain arrays of the correct vector types (`vec3[]`, `vec2[]`).
- `calculateNormals` and `invertNormals` modify the mesh data in place; external state relying on the original normal values must be preserved before calling these methods.
- `tangents` and `bitangents` are optional; calling `calculateTangentsAndBitangents` populates them if they are missing.

## Configuration
No configuration.
