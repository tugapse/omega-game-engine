# gltf-types.ts (src/parsers/gltf/gltf-types.ts)

This file defines the TypeScript interfaces and constant values that represent the structure of a glTF 2.0 JSON file, adhering to the Khronos specification.

## Look here to
- Define a new component type constant for glTF parsing.
- Model a specific structure within the glTF document, like `GltfMaterial` or `GltfNode`.
- Understand the required shape for the top-level `GltfDocument`.
- Determine the valid types for accessor data (`GltfAccessorType`).

## Not here
- The logic for parsing the actual binary data from a `GltfBuffer`.
- The implementation of the glTF loading pipeline (handled elsewhere).
- How to resolve URI references within `GltfImage` or `GltfBuffer`.

## How it works
Definitions only: no runtime flow. This file defines the data structures (`GltfAsset`, `GltfBuffer`, `GltfDocument`, etc.) that are used to model the contents of a glTF 2.0 file.

## Changing it
### Adding a new glTF component type
1. Define a new constant using the established pattern (e.g., `export const GLTF_COMPONENT_NEW = XXXX;`).
2. Ensure the new constant value is consistent with the glTF 2.0 specification.

### Modifying a specific glTF structure
1. Locate the relevant interface (e.g., `GltfMaterial`, `GltfPrimitive`).
2. Add or modify properties as required by the new specification version or feature.

## Contracts & pitfalls
- The interfaces strictly follow the Khronos glTF 2.0 specification; deviations may cause parsing errors downstream.
- `GltfAccessorType` must be one of the predefined string literals ('SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT2' | 'MAT3' | 'MAT4').
- `GltfMaterial.alphaMode` must be one of 'OPAQUE', 'MASK', or 'BLEND'.

## Configuration
No configuration.
