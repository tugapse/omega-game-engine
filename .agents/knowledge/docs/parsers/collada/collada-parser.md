# ColladaParser (`src/parsers/collada/collada-parser.ts`)

This file is responsible for parsing COLLADA (.dae) XML files into a structured `ModelData` object, handling node hierarchies, geometry, materials, skinning, and animations.

## Look here to
- determine if a given buffer contains a valid COLLADA document using `ColladaParser.isCollada`.
- understand the overall conversion flow from raw XML text to `ModelData` via `ColladaConverter.convert()`.
- find how geometry primitives are mapped to nodes and how skinning data is calculated in `ColladaConverter.readPrimitive`.
- see how material properties like albedo and normal maps are extracted from COLLADA effects in `ColladaConverter.readMaterial`.
- trace how animation channels are decomposed from matrix data into translation, rotation, and scale clips in `ColladaConverter.matrixChannels`.

## Not here
- The definition of the final `ModelData` structure: see [core/model/model-data.md](/core/model/model-data.md).
- The specific structure of an animation clip: see [animation/animation-clip.md](/animation/animation-clip.md).
- The definition of raw mesh data: see [core/mesh.md](/core/mesh.md).
- The resolution of external image paths: this is handled by `ModelInstantiator.instantiate`'s `resolveImage`.

## How it works
### Initializing Conversion
1. Call `ColladaParser.parse(text)` to initiate parsing.
2. This creates a `ColladaConverter` instance, which indexes all XML elements using `ColladaConverter` constructor.
3. `ColladaConverter.convert()` is called, which reads asset metadata (unit scale, up axis).
4. It locates the scene, then iterates over all `<node>` elements within the scene, calling `readNode(node, -1)` for each.
5. After nodes are processed, it iterates through `pendingSkins` and calls `readSkin(skin)` for each.
6. Finally, `readAnimations()` is called to extract all animation clips.

### Reading a Node
1. `readNode(el, parent)` is called for a node element.
2. It calculates the node's local transformation matrix using `localMatrix(el)`.
3. It registers the node in `this.model.nodes` and updates index maps.
4. It checks for `<instance_geometry>` children, calling `readGeometry(geometry)` and `attachPrimitives(...)` to link geometry to the node.
5. It checks for `<instance_controller>` children, pushing a pending skin entry to `this.pendingSkins`.
6. It recursively calls `readNode(child, index)` for all child nodes.

### Reading Geometry
1. `readGeometry(geometry)` is called, checking `geometryCache` first.
2. It iterates over primitive lists (`triangles`, `polylist`, `polygons`) within the geometry's `<mesh>`.
3. `readPrimitive(mesh, list)` is called for each list.
4. `readPrimitive` gathers input data (position, normal, UV) by resolving sources via `readSource()`.
5. It constructs `MeshData` by iterating over vertices, generating unique keys (`pi/ni/ui`) to de-duplicate vertices, and populating `positionOf`.
6. The resulting `Primitive` object is returned and cached.

### Reading a Skin
1. `readSkin(entry)` is called for a pending skin entry.
2. It reads the `<skin>` element and resolves the geometry source.
3. It reads joint names and inverse bind matrices (`invBind`) from sources.
4. For each joint, it finds the corresponding node index and calculates the skin's `inverseBindMatrices` by multiplying the matrix by the bind shape matrix.
5. It reads vertex weights and influences from `<vertex_weights>`.
6. It transforms the raw primitives into `SkinnedMeshData` using `ColladaConverter.toSkinned()`, which calculates final joint assignments and weights per vertex.
7. The resulting skin is added to `this.model.skins`, and primitives are attached to the node using `attachPrimitives`.

## Changing it
### Modifying how geometry is de-duplicated during skinning
1. Locate `ColladaConverter.readPrimitive` to understand how `positionOf` is populated.
2. Modify the key generation logic (`const key = \`${pi}/${ni}/${ui}\`;`) within `readPrimitive` if a different vertex uniqueness criterion is required.
3. Ensure that if the key logic changes, the subsequent use of `positionOf` in `ColladaConverter.toSkinned` remains valid.
4. Test against a complex skinned model to verify vertex mapping integrity.

### Changing animation channel extraction logic
1. Modify `ColladaConverter.matrixChannels` to change how matrices are decomposed (e.g., if a different rotation representation is needed).
2. Update the logic that checks for negative quaternion scaling (`if (k > 0 && q[0] * r[k * 4 - 4] + ... < 0)`) if the sign convention needs adjustment.
3. Verify that the resulting `AnimationChannel` properties (`translation`, `rotation`, `scale`) match the expected format in [animation/animation-clip.md](/animation/animation-clip.md).

## Contracts & pitfalls
- Geometry primitives are indexed based on the order they appear in the primitive list (`k > 0` in `attachPrimitives`), which dictates if a new child node is created.
- Material binding relies on the material symbol (`im.attrs.symbol`) matching a key in the instance element. If the symbol is missing, the primitive's material name is used as a fallback.
- COLLADA matrices are read row-by-row but stored in `gl-matrix` column-major format, requiring the use of `ColladaConverter.rowMajor()`.
- Skinning relies on the assumption that the number of joints read matches the expected structure for vertex weights/influences.
- Image paths are resolved relative to the COLLADA file structure, and the path must be correctly formatted for `ModelInstantiator.instantiate` to resolve it.

## Configuration
No configuration.
