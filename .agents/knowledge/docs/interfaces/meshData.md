# IMeshData (`interfaces/meshData.ts`)

This file defines the structure for geometric mesh data, including vertex positions, normals, UV coordinates, and optional tangent/bitangent vectors, ensuring it adheres to JSON serialization standards.

## Look here to
- What structure must be used to represent mesh geometry data?
- How do I ensure mesh data can be serialized to and from JSON?
- Where is the contract for mesh data fields like `vertices` and `indices` defined?
- How can I programmatically calculate smooth normals or tangents for a mesh?

## Not here
- The implementation details of JSON serialization: handled by `JsonSerializable` ([core/json-serializable.md]).
- The specific vector math operations: relies on types from `gl-matrix`.

## How it works
### Defining Mesh Structure
1. The `IMeshData` interface is defined, inheriting from `JsonSerializable`.
2. It mandates fields for `vertices` (`vec3[]`), `normals` (`vec3[]`), `uvs` (`vec2[]`), and `indices` (`number[]`).
3. It optionally includes `tangents` and `bitangents` (`vec3[] | undefined`).
4. It requires a unique identifier, `uuid` (`string`).
5. It exposes methods (`calculateNormals`, `invertNormals`, `calculateTangentsAndBitangents`) that operate on the mesh data structure in place.

## Changing it
### Adding a new optional mesh component (e.g., colors)
1. Add a new optional field (e.g., `colors?: vec3[]`) to the `IMeshData` interface.
2. If the new component requires serialization, ensure it conforms to `JsonSerializable` requirements.
3. Update any consuming code that relies on the structure to handle the new optional field.

## Contracts & pitfalls
- All implementations of `IMeshData` must implement `JsonSerializable` to ensure correct serialization/deserialization.
- The `vertices`, `normals`, and `uvs` arrays must contain corresponding data for the mesh to be valid for rendering.
- `calculateNormals()` and `calculateTangentsAndBitangents()` modify the mesh data in place; ensure state is managed correctly before calling these methods.

## Configuration
No configuration.
