# ColladaParser (`src/parsers/collada/collada-parser.ts`)

This file is responsible for parsing COLLADA (.dae) files, converting the XML structure into a structured `ModelData` object containing nodes, meshes, materials, skins, and animation clips.

## Look here to
- determine if an uploaded buffer contains a COLLADA document using `isCollada`.
- convert a raw COLLADA text string into a complete `ModelData` structure via `parseCollada`.
- understand how node transformations (translation, rotation, scale) are derived from XML elements using `localMatrix`.
- find where skinning data (inverse bind matrices and weights) is calculated from XML inputs.
- locate the logic for resolving image paths referenced within the COLLADA structure using `readImage`.

## Not here
- The definition of `ModelData`, `ModelNode`, `ModelMaterial`, etc., which are defined in [core/model/model-data.md](/core/model/model-data.md).
- The specific implementation of animation interpolation, which is handled by the `AnimationChannel` structure in [animation/animation-clip.md](/animation/animation-clip.md).
- The core mesh data structure (`MeshData`) definition, found in [core/mesh.md](/core/mesh.md).

## How it works
### Parsing the Document
1. `parseCollada(text)` calls `ColladaConverter(parseXml(text))` to initialize the converter with the parsed XML.
2. `ColladaConverter.convert()` reads the `asset` to determine `unitScale` and checks for `up_axis`.
3. It locates the primary `scene` element, then iterates over all `<node>` children within it, calling `readNode` for each.
4. It processes all pending skins by iterating over `this.pendingSkins` and calling `readSkin` for each.
5. Finally, it calls `readAnimations()` to process all animation data.

### Reading a Node
1. `readNode(el, parent)` creates a `ModelNode`, calculating its local transformation matrix using `localMatrix(el)`.
2. It indexes the node by ID, SID, and Name.
3. It checks for `<instance_geometry>` children, calling `readGeometry` to get primitives and `attachPrimitives` to add them to the model.
4. It checks for `<instance_controller>` children, queuing the skin data into `this.pendingSkins` via `this.materialBindings(inst)`.
5. It recursively calls `readNode` for all child `<node>` elements.

### Reading Geometry (Mesh)
1. `readGeometry(geometry)` checks `geometryCache` for the ID. If not found, it iterates over `<mesh>` children.
2. For each primitive list (`triangles`, `polylist`, `polygons`), `readPrimitive` is called.
3. `readPrimitive` gathers input data (Position, Normal, TexCoord) by resolving sources via `readSource`.
4. It constructs `MeshData`, using a `byKey` map to ensure unique vertices based on position/normal/UV combinations.
5. It calculates the final vertex indices and populates `positionOf` for skinning purposes.

### Reading a Skin
1. `readSkin(entry)` finds the `<skin>` element and resolves the geometry source.
2. It reads the `bind_shape_matrix` and joint information.
3. It reads joint names and inverse bind matrices (`INV_BIND_MATRIX`), calculating the final `inverseBindMatrices` by multiplying the matrix by the `bindShape`.
4. It parses vertex weights and joint influences from `<vertex_weights>`, mapping influences to the corresponding geometry positions.
5. It calls `readGeometry` and then `attachPrimitives`, passing the skin index and the calculated influences to `toSkinned`.

### Reading Materials
1. `readMaterial(id)` looks up the material by ID.
2. It resolves the effect URL and parses parameters within the `profile_COMMON`.
3. It uses helper functions to resolve texture references (e.g., diffuse, specular) by checking for `sampler2D` sources and subsequently calling `readImage`.
4. It stores the resulting `ModelMaterial` in `this.model.materials`.

## Changing it
### Modifying how unit scale is determined
1. Locate `ColladaConverter.convert()`.
2. Change the logic that reads `xmlChild(asset, 'unit')?.attrs.meter` to read from a different attribute or element.
3. Ensure that if the new source is missing, the fallback `this.model.unitScale = 1` remains effective.

### Changing the default node naming convention
1. Modify `ColladaConverter.readNode()`.
2. Adjust the line setting `node: ModelNode` to use a different fallback name if `el.attrs.name`, `el.attrs.id`, or `el.attrs.sid` are absent.

### Altering how UV coordinates are inverted
1. Locate `ColladaConverter.readPrimitive()`.
2. Change the UV calculation line: `out.uvs.push(uv ? vec2.fromValues(uv.data[ui * uv.stride], 1 - uv.data[ui * uv.stride + 1]) : vec2.create());` to reflect a different coordinate system convention.

## Contracts & pitfalls
- The `readPrimitive` function assumes that if `polylist` is used, the first element in `pLists` corresponds to vertex counts (`vcount`).
- The `readSkin` function assumes that joint names can be found via ID, SID, or Name; if none are found, it defaults to node index 0, which may hide errors.
- The `toSkinned` function assumes a maximum of 4 joints per vertex and that the sum of weights should be normalized if greater than zero.
- `readAnimations` skips channels that do not result in a full 16-element matrix output, which may silently discard valid animation data.

## Configuration
No configuration.
