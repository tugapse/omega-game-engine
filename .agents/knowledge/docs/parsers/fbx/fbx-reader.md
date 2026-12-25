# FbxReader (`src/parsers/fbx/fbx-reader.ts`)

This file provides the logic to parse FBX files, supporting both binary (version 7.x) and ASCII formats, converting the structure into a hierarchical node tree.

## Look here to
- How to check if an `ArrayBuffer` contains a valid FBX file (binary or ASCII)?
- How to read a binary FBX file, including handling zlib decompression for arrays?
- How to read an ASCII FBX file, including parsing embedded base64 content?
- How to retrieve a specific property value from a child node within the parsed tree?
- What are the supported FBX versions for reading (must be 7.x)?

## Not here
- The top-level routing logic for selecting which parser to use ([index.md](/index.md)).
- The implementation details of zlib decompression (handled via `DecompressionStream`).

## How it works
### Binary FBX Reading Flow
1. `FbxReader.read(buffer)` is called.
2. `FbxReader.version(buffer)` checks the magic signature and returns the FBX version, or `null`.
3. If `version` is `null` and `FbxReader.isAscii(buffer)` is true, the flow delegates to `FbxReader.readAscii`.
4. If `version` is not `null`, it checks if the version is $\ge 7000$. If not, an error is thrown.
5. A `Reader` instance is created, determining if data is "wide" (64-bit).
6. `reader.readNodes(27, buffer.byteLength)` recursively traverses the binary structure, populating nodes and identifying compressed arrays into `reader.pending`.
7. `Promise.all(reader.pending.map(FbxReader.inflateInto))` awaits the decompression and decoding of all pending compressed arrays.
8. The resolved version and node tree are returned.

### ASCII FBX Reading Flow
1. `FbxReader.read(buffer)` calls `FbxReader.isAscii(buffer)` which returns true.
2. The buffer is decoded to a string, and `FbxReader.readAscii(text)` is called.
3. `AsciiTokens(text)` tokenizes the input string.
4. `FbxReader.parseAsciiNodes(tokens, false)` iterates through tokens, calling `FbxReader.parseAsciiNode` for each node definition.
5. `FbxReader.parseAsciiNode` recursively calls `FbxReader.parseAsciiNodes` when encountering a '{' to handle children.
6. If the node name is 'Content', embedded base64 strings are decoded into a single `Uint8Array` property.
7. The header node is searched to extract the `FBXVersion`, which is validated against $\ge 7000$.
8. The version and node tree are returned.

### Binary Property Decoding Flow
1. During binary reading, `Reader.readProps` encounters a type marker ('f', 'd', 'l', 'i', 'b').
2. If the encoding indicates compression (encoding === 1), a `PendingArray` is created and added to `reader.pending`.
3. If not compressed, `FbxReader.decodeArray` is called, which uses `DataView` to read the raw bytes into the appropriate typed array (`Float32Array`, `Float64Array`, etc.).

## Changing it
### Modifying Binary FBX Version Support
1. Update the version check in `FbxReader.read` to support newer FBX versions.
2. If new data types are introduced in newer versions, update `Reader.readProps` to handle the new type markers.

### Changing ASCII Array Type Detection
1. Modify the `INT_ARRAYS` regex in the file to include new array naming conventions.
2. Update `FbxReader.parseAsciiArray` if the expected default array type needs to change (e.g., from `Float64Array` to something else).

### Adjusting Binary Property Decoding Logic
1. Modify `FbxReader.decodeArray` to support a new FBX type identifier.
2. If the new type requires different byte ordering or data interpretation, update the `DataView` access logic within the `switch` statement.

## Contracts & pitfalls
- Binary reading relies on the FBX file structure being strictly adhered to; incorrect offsets will lead to parsing errors or reading garbage data.
- The `Reader` class assumes that the `end` offset provided to `readNodes` correctly terminates the current node list.
- `FbxReader.decodeArray` assumes little-endian byte order (`true` in `DataView` methods) for all numeric types.
- ASCII parsing relies on the structure `Name: value, value { children }` and the specific tokenization rules in `AsciiTokens`.
- The `FbxReader.value` method only retrieves the *first* property (`props[0]`) associated with a child node.
- Binary arrays compressed with zlib require a runtime environment supporting `DecompressionStream` (Node 18+ or modern browser).

## Configuration
No configuration.
