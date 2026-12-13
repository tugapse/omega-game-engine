# IMeshData (`interfaces/meshData.ts`)

This file defines the `IMeshData` interface, which structures geometric mesh data including vertex positions, normals, UVs, indices, and optional tangent/bitangent vectors.

## Look here to
- What structure must be used to represent mesh geometry data?
- How do I ensure mesh data conforms to serialization standards?
- Where is the contract for mesh data structure defined?
- How can I programmatically calculate smooth normals for a mesh?
- How do I invert the normal vectors within a mesh data structure?

## Not here
- Logic for loading or saving mesh data: Handled by implementations of `JsonSerializable` ([core/json-serializable.md](/core/json-serializable.md)).
- Specific vector math implementations: Relies on `gl-matrix` types (`vec2`, `vec3`).

## How it works
### Defining Mesh Structure
1. The `IMeshData` interface requires concrete properties: `vertices` (vec3[]), `normals` (vec3[]), `uvs` (vec2[]), and `indices` (number[]).
2. Optional properties `tangents` (vec3[] | undefined) and `bitangents` (vec3[] | undefined) can be present.
3. It mandates a unique identifier (`uuid: string`).
4. It inherits from `JsonSerializable`, ensuring serialization capability.

### Mesh Calculation Flow
1. Calling `calculateNormals()` operates on the existing `vertices` and `indices` to compute and update the `normals` array in place.
2. Calling `invertNormals()` modifies the existing `normals` array by inverting the direction of every vector within it.
3. Calling `calculateTangentsAndBitangents()` computes and populates the `tangents` and `bitangents` arrays based on the mesh geometry.

## Changing it
### Adding a new geometric property (e.g., color)
1. Add the new property (e.g., `colors: vec3[]`) to the `IMeshData` interface definition.
2. Update any consuming code that relies on the structure to handle the new field.
3. Ensure the new property is compatible with `JsonSerializable` expectations if it needs serialization.

## Contracts & pitfalls
- All implementations must satisfy the `JsonSerializable` contract inherited from [core/json-serializable.md](/core/json-serializable.md).
- `calculateNormals()` and `calculateTangentsAndBitangents()` modify the mesh data in place; do not assume they return a new object.
- `tangents` and `bitangents` are optional; code relying on them must check for their existence.

## Configuration
No configuration.
