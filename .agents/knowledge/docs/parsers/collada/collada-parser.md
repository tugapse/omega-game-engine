# ColladaParser (`src/parsers/collada/collada-parser.ts`)

This file is responsible for parsing COLLADA (.dae) XML files, converting the hierarchical structure, geometry, materials, and animation data into a structured `ModelData` object.

## Look here to
- determine if an input buffer contains a COLLADA document using `isCollada`.
- understand the overall flow of converting raw COLLADA XML text into a `ModelData` structure via `parseCollada`.
- find out how node transformations (translation, rotation, scale) are calculated from XML tags using `localMatrix`.
- see how geometry primitives are processed, including vertex deduplication and skinning setup in `readPrimitive`.
- check how animation channels are decomposed from matrices into translation, rotation, and scale clips in `matrixChannels`.
- investigate the process of resolving external references (like images or geometry) using the `ref` helper.

## Not here
- The definition of the final `ModelData` structure itself, which is in [core/model/model-data.md](/core/model/model-data.md).
- The specific implementation details of `MeshData` or `ModelMaterial`, which are defined in [core/mesh.md](/core/mesh.md) and [core/model/model-data.md](/core/model/model-data.md).
- The logic for resolving image paths relative to the model, which is handled by `instantiateModel` (mentioned in the docstring of `parseCollada`).

## How it works
### Parsing the document
1. `parseCollada(text)` is called, which instantiates `ColladaConverter` with the parsed XML.
2. `ColladaConverter.convert()` is executed:
    a. It reads `unitScale` and checks for `up_axis` from the `<asset>` tag.
    b. It locates the scene, either via `instance_visual_scene` or by finding the first `<visual_scene>`.
    c. It iterates over all `<node>` elements within the scene, calling `readNode` for each.
    d. After nodes are processed, it iterates over `pendingSkins` and calls `readSkin` for each.
    e. Finally, `readAnimations()` is called to extract animation clips.
3. The resulting `ModelData` is returned.

### Reading a Node
1. `readNode(el, parent)` is called for each node element.
2. It calculates the node's local transformation matrix using `localMatrix(el)`.
3. It registers the node in `this.model.nodes` and updates index maps.
4. It checks for `<instance_geometry>` children: if found, it calls `readGeometry` and `attachPrimitives` to add meshes.
5. It checks for `<instance_controller>` children: if found, it pushes a pending skin entry to `pendingSkins` after determining material bindings.
6. It recursively calls `readNode` for all child `<node>` elements.

### Reading Geometry
1. `readGeometry(geometry)` is called, checking `geometryCache` first.
2. It iterates over primitive lists (`triangles`, `polylist`, `polygons`) within the `<mesh>` element.
3. For each list, `readPrimitive` is called.
4. `readPrimitive` gathers input data (position, normal, texcoord) by resolving source references via `readSource`.
5. It constructs the `MeshData` object, using `byKey` to deduplicate vertices based on position/normal/UV combination.
6. It generates the `positionOf` array, mapping vertices to their index in the geometry data.
7. The resulting `Primitive` object is cached and returned.

### Reading a Skin
1. `readSkin(entry)` is called for each pending skin entry.
2. It locates the `<skin>` element and resolves the geometry source.
3. It reads joint names and inverse bind matrices using `readNames` and `readSource`.
4. It calculates the `ModelSkin` structure, applying the `bindShape` matrix to the inverse bind matrices.
5. It parses vertex weights and joint influences from `<vertex_weights>`.
6. It calls `readGeometry` to get the base primitives, then transforms them using `toSkinned` to create `SkinnedMeshData`.
7. It calls `attachPrimitives` to link the skinned mesh to the correct node.

### Reading Materials
1. `readMaterial(id)` is called to retrieve or create a `ModelMaterial`.
2. It resolves the material's effect URL and parses parameters within `profile_COMMON`.
3. It uses helper functions to resolve texture sources (e.g., diffuse, specular) by looking up Samplers and Images.
4. It populates `ModelMaterial` fields (albedo, emissive, normal) based on found textures or color definitions.

### Reading Animations
1. `readAnimations()` iterates through `<animation>` elements in `<library_animations>`.
2. For each channel, it resolves the node ID and the sampler source.
3. It reads time and output matrix data using `readSource`.
4. If the output is a full matrix, `matrixChannels` is called to decompose the matrix data into separate translation, rotation, and scale `AnimationChannel`s.
5. These channels are aggregated into a new `AnimationClip` and added to `this.model.clips`.

## Changing it
### Changing how units scale the model
1. Modify the logic within `ColladaConverter.convert()` where `meter` is read from the `<asset>` tag.
2. Adjust the condition `if (meter > 0)` if different scaling behavior is required for zero or negative values.

### Modifying how geometry is deduplicated
1. Change the key generation logic inside `readPrimitive` within the loop over `counts`.
2. Alter the key construction: `const key = \`${pi}/${ni}/${ui}\`;` to include or exclude specific vertex attributes.

### Altering skinning influence calculation
1. Modify the `toSkinned` function.
2. Change the logic for selecting the top 4 influences or how the final weight is normalized: `const sum = top.reduce((s, w) => s + w[1], 0);`.
3. Ensure that the resulting `joints` and `weights` arrays match the expected size for `SkinnedMeshData`.

## Contracts & pitfalls
- The `readSource` function assumes that data arrays are present and correctly structured within `<float_array>` and `<accessor>`. Failure to find these results in default values (e.g., stride 1).
- `readPrimitive` relies on the assumption that if `polylist` is used, the first element (`pLists[0]`) contains the vertex count (`vcount`).
- `readSkin` relies on the presence of specific semantic inputs (`JOINT`, `INV_BIND_MATRIX`, `WEIGHT`) within the skin's input definitions.
- The `toSkinned` function assumes a maximum of 4 joints per vertex and handles normalization by dividing by the sum of weights, defaulting to a fallback if the sum is zero.
- COLLADA UV coordinates are inverted in the parser: `1 - uv.data[ui * uv.stride + 1]` because COLLADA textures are assumed to be top-row first while the parser expects bottom-row first.

## Configuration
No configuration.
