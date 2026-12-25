# ObjModelParser (`src/parsers/obj/obj-model-parser.ts`)

This file is responsible for parsing the text content of Wavefront OBJ files into a structured `ModelData` representation suitable for rendering.

## Look here to
- determine if a given `ArrayBuffer` is a valid OBJ text file using `ObjModelParser.isObj`.
- understand how faces of arbitrary size are converted into triangles during parsing.
- find out how relative indices in OBJ files are resolved into absolute vertex/UV/normal indices.
- see how materials are indexed and assigned to nodes within the resulting `ModelData`.

## Not here
- The actual definition of `MeshData` structure: see [core/mesh.md](/core/mesh.md).
- The definition of `ModelData` and `ModelMaterial`: see [core/model/model-data.md](/core/model/model-data.md).
- How the final model is loaded or used by the application: see [index.md](/index.md).

## How it works
### Parsing OBJ Text
1. The `ObjModelParser.parse(text)` function iterates over lines of the input text, splitting by newlines.
2. It accumulates vertex positions (`v`), texture coordinates (`vt`), and vertex normals (`vn`) into separate arrays.
3. It tracks object/group names (`o`, `g`) and material assignments (`usemtl`), resetting the current part context when these tags are encountered.
4. When an 'f' line is found, it maps the corner definitions (e.g., "p/t/n") using the `index` helper to resolve raw string indices into array indices based on the current count of collected data.
5. The resulting `Part` objects are processed to build the final `ModelData`.
6. For each valid `Part`, `ObjModelParser.mesh` is called to create a `MeshData` object, and `ObjModelParser.material` is called to assign a material index.
7. The final `ModelData` containing nodes and meshes is returned, throwing an error if no faces are found.

### Creating MeshData from a Part
1. `ObjModelParser.mesh` iterates through the faces of a `Part`.
2. It uses a `byKey` map to deduplicate vertices based on the combination of position, UV, and normal indices.
3. For each unique corner, it pushes the 3D position to `out.vertices` and calculates the corresponding 2D UV, adjusting the Y coordinate to invert the OBJ texture coordinate system (1 - uv).
4. If normals are present for all corners, they are pushed to `out.normals`.
5. Each face is then fanned into triangles by pushing indices referencing the unique vertices found in the `byKey` map.

## Changing it
### Modifying how OBJ files are identified
1. Change the logic within `ObjModelParser.isObj` to alter the criteria for determining if a buffer is OBJ text.
2. Ensure the regex `/^\s*v\s+-?[\d.]/m` correctly matches the expected vertex line format.

### Changing the triangle fan logic
1. Modify the loop inside `ObjModelParser.mesh` where indices are pushed to `out.indices`.
2. Adjust the starting index (`k=1`) or the loop condition (`k+1 < corners.length`) to change how faces are triangulated.

## Contracts & pitfalls
- The `index` helper assumes that if a raw index is negative, it is relative to the *last* count of data added (e.g., `positions.length / 3`).
- The `ObjModelParser.mesh` function assumes that if `hasNormals` is true, all corners in the face must have valid normal indices (`c.normal >= 0`).
- UV coordinates are inverted upon insertion into `out.uvs` (`1 - uvs[uv * 2 + 1]`) because OBJ files assume bottom-left origin while the system expects top-left origin.
- The parser does not read associated `.mtl` files; material names are used as identifiers only.

## Configuration
No configuration.
