# PropBinReader (`src/props/prop-bin-reader.ts`)

This file defines the structures and logic for reading a binary prop file format (`.prop.bin`) baked by the Omega editor, providing typed access to mesh data, textures, and prop metadata.

## Look here to
- How do I read a baked prop file from raw bytes?
- What are the expected structures for `PropBinHeader` and `PropBinMesh`?
- Where is the constant `PROP_BIN_MAGIC` defined for file validation?
- How do I extract the vertex and index data for a specific mesh variant and LOD?
- What are the constraints on the header length and block offsets?

## Not here
- The definition of the editor's reader logic: this file mirrors `src/editor/scene/props/format/prop-bin-reader.ts`.
- The overall repository entry points: see [index.md](/index.md).

## How it works
### Reading a baked prop file
1. Input data (`ArrayBuffer` or `Uint8Array`) is converted to `Uint8Array` and checked for 4-byte alignment.
2. The file is validated against `PROP_BIN_MAGIC` and checked for minimum length (12 bytes).
3. The version number is read, and if it exceeds `PROP_BIN_VERSION`, a `PropBinError` is thrown.
4. The header length is read, and the header JSON is parsed from bytes 12 to $12 + \text{headerLength}$.
5. The vertex format is validated against `PROP_VERTEX_FLOATS`.
6. Block offsets for vertices and indices are validated to ensure they are aligned and within file bounds.
7. `Float32Array` (vertices) and `Uint16Array`/`Uint32Array` (indices) are created as views into the underlying buffer using the offsets from the header.
8. The function returns a `PropBin` object containing the header, raw vertex/index arrays, and methods to access specific meshes or textures.

### Accessing a specific mesh
1. The `mesh(variant, lod)` method searches `header.meshes` for a matching `variant` and `lod`.
2. If found, it returns a new object containing `vertices` and `indices` subarrays, correctly sliced based on the mesh's `firstVertex`/`firstIndex` and `vertexCount`/`indexCount`.

### Accessing a texture
1. The `texture(name)` method looks up the texture in `header.textures` using 'albedo' or 'normal'.
2. If found, it returns a `Uint8Array` subarray corresponding to the texture's offset and length.

## Changing it
### Modifying the binary file structure
1. Update `PROP_BIN_VERSION` if the file format changes.
2. Adjust the logic within `PropBinFile.read` to handle new magic bytes or header structure changes.
3. Update the `PropBinHeader` interface to reflect new fields in the JSON header.

### Changing vertex layout
1. Modify `PROP_VERTEX_FLOATS` if the vertex data structure changes.
2. Update the logic in `PropBinFile.read` to correctly interpret the vertex data based on the new float count.

## Contracts & pitfalls
- All block offsets in the header must be multiples of 4 bytes, and must fall within the file bounds.
- The header must be valid UTF-8 JSON, and its structure must match `PropBinHeader`.
- The vertex format must match `PROP_VERTEX_FLOATS` (currently 12).
- Mesh indices must be correctly bounded by the total vertex/index counts derived from the header.
- The `mesh` method returns `null` if no mesh matches the requested `variant` and `lod`.

## Configuration
No configuration.
