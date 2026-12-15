# FbxReader (`src/parsers/fbx/fbx-reader.ts`)

This file provides the core logic for parsing FBX files, supporting both binary (version 7.x) and ASCII formats, and structuring the data into a hierarchical node tree.

## Look here to
- determine if a given buffer is a binary or ASCII FBX file
- read an FBX file from an `ArrayBuffer` into its node structure
- understand how compressed binary arrays are inflated after initial parsing
- implement changes to support FBX versions outside of the 7.x range
- modify how ASCII arrays are parsed based on the node name

## Not here
- The overall application entry point or routing logic ([index.md](/index.md)).
- The specific implementation of zlib decompression, which relies on browser/Node 18+ APIs.

## How it works
### Binary FBX Parsing Flow
1. `readFbx` checks if the buffer is binary via `fbxVersion`.
2. If binary, it instantiates `Reader`, passing the buffer and a `wide` flag based on version (>= 7500).
3. `Reader.readNodes` recursively traverses the buffer, reading node headers, property counts, and child offsets.
4. For each node, `Reader.readProps` reads properties, calling `decodeArray` for simple types or queuing compressed arrays into `Reader.pending`.
5. After node structure is built, `readFbx` iterates over `reader.pending` and calls `inflateInto` for each item.
6. `inflateInto` uses `DecompressionStream` to decompress the raw bytes and updates the corresponding property in the node structure.
7. The final version and node tree are returned.

### ASCII FBX Parsing Flow
1. `readFbx` checks if the buffer is ASCII via `isAsciiFbx`.
2. If ASCII, it decodes the buffer to a string and calls `readAsciiFbx`.
3. `readAsciiFbx` initializes `AsciiTokens` with the text and calls `parseAsciiNodes`.
4. `parseAsciiNodes` iterates through tokens, calling `parseAsciiNode` for each key.
5. `parseAsciiNode` reads properties sequentially; if it encounters a count token, it calls `parseAsciiArray`.
6. `parseAsciiArray` determines the array type (`Int32Array` or `Float64Array`) based on the node name and consumes subsequent number tokens.
7. The resulting node tree is returned after extracting the version from the 'FBXHeaderExtension' node.

## Changing it
### Supporting a new FBX version
1. Update the version check logic within `readFbx` to handle the new version range.
2. If the new version requires different data layout, modify the `headerSize` calculation and offset reading within `Reader.readNodes`.
3. If the new version introduces new property types, update the `switch` statement inside `Reader.readProps`.

### Modifying ASCII array type detection
1. Update the `INT_ARRAYS` regex constant to include new node names that should map to `Int32Array`.
2. If a new array type (e.g., `Float32Array`) is needed, modify `parseAsciiArray` to check for the new name pattern and instantiate the correct array type.

## Contracts & pitfalls
- Binary parsing assumes FBX version 7.x; versions outside this range throw errors.
- Binary parsing relies on `DecompressionStream` being available (browser/Node 18+).
- `Reader.readNodes` relies on the structure being correctly terminated by a zero-value offset (`endOffset === 0`).
- `fbxValue` in `readAsciiFbx` defaults to 7000 if 'FBXVersion' is missing from the header node.
- `fbxValue` and `fbxChild` rely on the structure being perfectly formed; malformed input will lead to incorrect parsing or crashes.

## Configuration
No configuration.
