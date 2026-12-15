# PropBinReader (`src/props/prop-bin-reader.ts`)

This file is responsible for parsing and deserializing binary property files (`.prop.bin`) created by the Omega editor into structured TypeScript objects.

## Look here to
- How do I read a baked prop file (`.prop.bin`) into memory?
- What is the structure of the `PropBinHeader` when reading a file?
- How can I access the vertices or indices for a specific mesh variant and LOD?
- What are the constraints on the file format version (`PROP_BIN_VERSION`)?
- How do I retrieve a texture (albedo or normal) from the parsed prop?

## Not here
- The definition of the prop categories ('tree', 'grass', 'stone', 'rock') is defined in the `PropBinHeader` interface.
- The overall entry point for asset loading is likely in [index.md](/index.md).

## How it works
### Reading a baked prop
1. Input `data` (ArrayBuffer or Uint8Array) is converted to `Uint8Array` (`bytes`).
2. Input is checked for alignment (must be a multiple of 4 bytes) and minimum length.
3. The magic bytes (`PROP_BIN_MAGIC`) are checked to confirm the file type.
4. The version (`view.getUint32(4, true)`) is read and checked against `PROP_BIN_VERSION`.
5. The header length is read, and the header JSON is decoded and parsed.
6. The vertex format is validated against `PROP_VERTEX_FLOATS`.
7. Block offsets for vertices and indices are validated against file boundaries using the internal `block` helper.
8. The main vertex (`Float32Array`) and index (`Uint16Array` or `Uint32Array`) blocks are constructed as views into the byte buffer.
9. The function returns a `PropBin` object containing the header and the raw data views, along with accessor methods (`mesh`, `texture`).

## Changing it
### Updating the required vertex format
1. Modify `PROP_VERTEX_FLOATS` constant in `src/props/prop-bin-reader.ts`.
2. Update the validation logic inside `readPropBin` to accept the new format count.

### Changing the supported prop categories
1. Modify the union type definition for `category` within `PropBinHeader` in `src/props/prop-bin-reader.ts`.
2. Ensure any downstream system consuming `PropBinHeader` is updated to handle the new category string.

## Contracts & pitfalls
- The file must start with the magic bytes `OPRP`.
- The header JSON must be valid and must not extend past the file length.
- All block offsets (vertices, indices) must be multiples of 4 bytes.
- The `mesh(variant, lod)` method returns `null` if no mesh matches the requested variant/LOD combination.
- The `texture(name)` method returns `null` if the texture entry is missing or if its calculated end offset exceeds the file length.

## Configuration
No configuration.
