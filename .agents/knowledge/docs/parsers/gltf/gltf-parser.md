# GltfParser (`src/parsers/gltf/gltf-parser.ts`)

This file is responsible for parsing glTF 2.0 files (both `.glb` binary and `.gltf` JSON) into a structured `ModelData` object containing scene hierarchy, meshes, materials, and animations.

## Look here to
- How to determine if an input buffer is a `.glb` or `.gltf` file.
- How to configure the parser to force flat shading for meshes lacking vertex normals.
- The sequence of operations required to convert raw glTF data into `ModelData`.
- How to handle the transformation decomposition (translation, rotation, scale) of a glTF node.

## Not here
- The definition of the underlying data structures like `ModelData` or `MeshData` ([core/model/model-data.md]).
- The specific logic for reading individual buffer views or accessing raw glTF types ([./gltf-types.md]).
- The handling of scene loading or rendering pipeline setup ([engine.md]).

## How it works
### Parsing a glTF/GLB buffer
1. `GltfParser.parse(buffer, options)` is called, which uses `GltfReader.read(buffer)` to separate the glTF document (`doc`) and binary data (`bin`).
2. A `GltfConverter` instance is created, which resolves external buffers using `resolveBuffers()`.
3. The `convert()` method executes the parsing pipeline in order: `readImages()`, `readMaterials()`, `readMeshes()`, `readNodes()`, `readSkins()`, and finally `readAnimations()`.
4. `readMeshes()` iterates over glTF meshes, calling `parsePrimitive()` for each primitive.
5. `parsePrimitive()` reads position, normal, UV, and potentially joint/weight data using `GltfAccessorReader` to construct a `MeshData` (or `SkinnedMeshData`).
6. `readNodes()` traverses the node hierarchy (starting from scene roots) to build the `ModelData.nodes` array, mapping glTF indices to internal indices using `nodeMap`.
7. `readSkins()` uses the established `nodeMap` to resolve joint indices for each skin.
8. `readAnimations()` iterates through animations, mapping target node names to their internal indices via `nodeMap` to build `AnimationClip`s.

### Resolving external buffers
1. `resolveBuffers()` checks the `doc.buffers` array.
2. If a buffer entry has no `uri`, it defaults to using the main binary buffer (`this.bin`).
3. If a `uri` exists, `GltfReader.decodeDataUri()` attempts to decode it; if successful, the bytes are used; otherwise, `undefined` is stored.

## Changing it
### Adjusting Mesh Shading Behavior
1. Modify the `GltfParseOptions` interface to introduce a new shading flag if needed.
2. Update the logic inside `parsePrimitive()` to check the new flag alongside the existing `this.options.flatShading` check when determining `mesh.flatShading`.

### Modifying Node Transformation Decomposition
1. Edit the static method `GltfConverter.decomposeNodeTransform(src)` to change how `mat4` is decomposed into translation, rotation, and scale.
2. Ensure that any changes to the returned `vec3` or `quat` structures are compatible with how `ModelNode` consumes them.

## Contracts & pitfalls
- The `nodeMap` relies on a complete traversal of the node hierarchy before skin and animation data can be correctly resolved; ensure `readNodes()` runs before `readSkins()` and `readAnimations()`.
- `readMeshes()` explicitly skips any primitive mode that is not `GLTF_MODE_TRIANGLES`.
- When creating nodes from primitives with multiple references, the first primitive populates the main node, and subsequent primitives create identity child nodes under it.
- The `decomposeNodeTransform` method assumes that if a `matrix` is present, it is a valid 4x4 matrix, and it handles non-uniform scaling by dividing components before quaternion extraction.

## Configuration
No configuration.
