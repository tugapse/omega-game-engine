# GltfParser (`src/parsers/gltf/gltf-parser.ts`)

This file is responsible for parsing glTF 2.0 files (both `.glb` binary and `.gltf` JSON) into a structured `ModelData` object containing scene hierarchy, meshes, materials, animations, and images.

## Look here to
- How to check if a raw buffer is a `.glb` or `.gltf` file.
- How to configure the parser to force flat shading on meshes lacking vertex normals.
- How to initiate the full parsing process from a raw `ArrayBuffer`.
- Where to find the logic for resolving external or embedded image data URIs.
- How the node hierarchy is constructed from glTF nodes, including handling multiple primitives per node.

## Not here
- The definition of the final `ModelData` structure: detailed in [core/model/model-data.md](/core/model/model-data.md).
- The structure of animation properties and channels: detailed in [animation/animation-clip.md](/animation/animation-clip.md).
- The implementation details of mesh geometry: detailed in [core/mesh.ts](/core/mesh.md).
- The logic for reading specific accessor types (like `vec3`, `mat4`): handled by [./gltf-accessor.ts](/src/parsers/gltf/gltf-accessor.ts).

## How it works
### Parsing a Buffer
1. `GltfParser.parse(buffer, options)` is called, which uses `GltfReader.read(buffer)` to separate the glTF document (`doc`) and binary data (`bin`).
2. A `GltfConverter` instance is created, which resolves all necessary external/embedded buffers via `resolveBuffers()`.
3. The `convert()` method executes the parsing steps in order: `readImages()`, `readMaterials()`, `readMeshes()`, `readNodes()`, `readSkins()`, and finally `readAnimations()`.

### Reading Images
1. `readImages()` iterates over `doc.images`.
2. If `bufferView` exists, `reader.readBufferView()` is used to extract binary data.
3. If `uri` exists, `GltfReader.decodeDataUri()` is attempted; if it fails, `mimeFromPath(img.uri)` is used as a fallback MIME type.

### Reading Meshes
1. `readMeshes()` iterates over `doc.meshes`.
2. For each mesh, it iterates over primitives, skipping any that are not `GLTF_MODE_TRIANGLES`.
3. `parsePrimitive(prim)` is called to extract geometry (positions, normals, UVs, indices).
4. If `JOINTS_0` and `WEIGHTS_0` attributes are present, `SkinnedMeshData` is created; otherwise, `MeshData` is used.
5. The resulting `MeshData` is added to `model.meshes`, and a reference is stored in `meshPrimitives`.

### Reading Nodes
1. The parent-child relationships are pre-calculated into `parentOf` array.
2. Scene roots are identified from `doc.scenes` (defaulting to scene 0).
3. A depth-first traversal (`visit`) is performed to create an ordered list of nodes.
4. For each source node, a `ModelNode` is created, its index is mapped in `nodeMap`, and it is added to `model.nodes`.
5. If a node has multiple primitives, subsequent primitives create identity child nodes under the main node to preserve material separation.

### Reading Animations
1. `readAnimations()` iterates over `doc.animations`.
2. For each animation, it iterates over channels, filtering for 'translation', 'rotation', or 'scale' paths.
3. The target node's glTF index is mapped to the engine's `ModelData.nodes` index using `nodeMap`.
4. Sampler input (times) and output (values) are read using `reader.readFloat32()`.
5. An `AnimationClip` is created and pushed to `model.clips`.

## Changing it
### Adjusting Mesh Shading Behavior
1. Modify the `GltfParseOptions` interface to add a new shading option if needed.
2. Update the logic inside `parsePrimitive` to check for the new option and adjust the `mesh.flatShading` or `mesh.providedNormals` flags accordingly.

### Modifying Node Hierarchy Construction
1. Change the logic within `readNodes` to alter how scene roots are selected (e.g., if `doc.scenes` is empty or structured differently).
2. If the node mapping logic needs adjustment, modify how `parentOf` is populated or how `nodeMap` is populated during traversal.

## Contracts & pitfalls
- The parser assumes that if `doc.scene` is present, it points to a valid scene index within `doc.scenes`.
- `readNodes` relies on `nodeMap` being correctly populated before `readSkins` and `readAnimations` are called, as these methods use the mapped indices.
- `parsePrimitive` assumes that if `prim.attributes['POSITION']` is missing, the primitive cannot be parsed, returning `null`.
- `decomposeNodeTransform` handles matrix vs. separate translation/rotation/scale inputs, but non-uniform scale extraction relies on specific matrix component division which might hide issues if the input matrix is malformed.

## Configuration
No configuration.
