# FbxReader (`src/parsers/fbx/fbx-reader.ts`)

This file is responsible for parsing both binary and ASCII FBX file formats into a standardized tree structure of `FbxNode` objects.

## Look here to
- determine if a buffer is a valid FBX file using `isFbx`
- read a binary FBX file, handling compressed arrays via `readFbx`
- parse an ASCII FBX file using `readAsciiFbx`
- find a specific child node by name using `fbxChild`
- extract the first property value of a named child using `fbxValue`

## Not here
- The overall repository structure or entry points: see [index.md](/index.md).
- The implementation details of decompression: handled by `DecompressionStream` in `inflateInto`.

## How it works
### Binary FBX Reading Flow
1. `readFbx` checks if the buffer is binary FBX using `fbxVersion`.
2. If binary, it initializes a `Reader` instance, setting `wide` based on the FBX version.
3. `Reader.readNodes` iterates through the file structure, reading node headers (including end offsets) and recursively calling itself for children.
4. `Reader.readProps` parses properties based on type codes ('Y', 'C', 'I', 'F', etc.).
5. If a property type ('f', 'd', 'l', 'i', 'b') indicates compressed data (encoding === 1), the data is stored in `Reader.pending`.
6. After `Reader.readNodes` completes, `Promise.all(reader.pending.map(inflateInto))` inflates all pending compressed arrays.
7. `inflateInto` uses `DecompressionStream` to decompress the byte data and replaces the placeholder in `item.props` with the decoded array.
8. The final version and node tree are returned.

### ASCII FBX Reading Flow
1. `readAsciiFbx` takes the raw text content.
2. It initializes `AsciiTokens` to tokenize the input string.
3. `parseAsciiNodes` iterates through tokens, calling `parseAsciiNode` for each key found.
4. `parseAsciiNode` processes properties, recursively calling `parseAsciiNodes` when it encounters a '{' for children.
5. If the node name is 'Content', it filters for string properties, decodes them from base64, and aggregates them into a single `Uint8Array` property.
6. Arrays are parsed by `parseAsciiArray`, which reads comma-separated numbers into the appropriate typed array (`Int32Array` or `Float64Array`).
7. The version is extracted from the 'FBXHeaderExtension' node.

## Changing it
### Modifying Binary FBX Version Support
1. Update the version check logic within `readFbx` to support newer FBX versions.
2. If structural changes are expected in newer versions, update the header size logic in `Reader.readNodes` (checking `this.wide`).
3. If new property types are introduced, update the `switch` statement in `Reader.readProps`.

### Changing ASCII Array Parsing Behavior
1. Modify `parseAsciiArray` to handle a different default array type (e.g., switching from `Float64Array` to `Float32Array`).
2. Update the regex `INT_ARRAYS` if the definition of index arrays changes.
3. If array values are no longer comma-separated but appear on new lines, update the loop logic in `parseAsciiArray`.

## Contracts & pitfalls
- Binary reading relies on the FBX version being 7.x; versions below 7000 will throw an error.
- Binary reading requires Node 18+ or browser support for `DecompressionStream` for compressed arrays.
- ASCII parsing assumes specific tokenization rules (e.g., values are separated by commas or newlines).
- The `fbxValue` function assumes that if a child exists, the target property is the first element (`props[0]`).
- The `Reader` class relies on the `endOffset` correctly marking the boundary of a node structure.

## Configuration
No configuration.
