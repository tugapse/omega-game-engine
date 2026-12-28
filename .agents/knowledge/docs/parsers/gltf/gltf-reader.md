# GltfReader (`src/parsers/gltf/gltf-reader.ts`)

This file provides static methods for reading and parsing both standalone glTF 2.0 JSON files and binary GLB containers, handling data URI decoding as well.

## Look here to
- determine if a raw buffer is a GLB binary container using `GltfReader.isGlb`.
- check if a raw buffer is a glTF 2.0 JSON document using `GltfReader.isGltf`.
- read a buffer to get the `GltfDocument` and optional binary data using `GltfReader.read`.
- decode a `data:` URI string into raw bytes and MIME type using `GltfReader.decodeDataUri`.
- understand the internal logic for parsing GLB chunks, specifically identifying JSON and BIN chunks in `GltfReader.readGlb`.

## Not here
- The structure or definition of the `GltfDocument` itself (defined in `./gltf-types`).
- The top-level routing logic for file type detection (handled by `index.ts` or related entry points).

## How it works
### Reading a GLB binary container
1. `GltfReader.read(buffer)` calls `GltfReader.isGlb(buffer)` to confirm the buffer is a GLB.
2. If true, `GltfReader.readGlb(buffer)` is executed.
3. `readGlb` iterates through chunks in the buffer, using `DataView` to read chunk length and type.
4. If `chunkType` is `GLB_CHUNK_JSON`, the JSON bytes are decoded and parsed into `doc`.
5. If `chunkType` is `GLB_CHUNK_BIN`, the binary bytes are extracted into `bin`.
6. The loop continues until all chunks are processed, and the function returns `{ doc, bin }`.

### Reading a standalone glTF JSON file
1. `GltfReader.read(buffer)` calls `GltfReader.isGlb(buffer)` and finds it false.
2. The buffer is decoded from UTF-8 text.
3. `JSON.parse(text)` converts the string into `doc`.
4. `GltfReader.validateVersion(doc)` is called to ensure the version is 2.x.
5. The function returns `{ doc }`.

### Decoding a Data URI
1. `GltfReader.decodeDataUri(uri)` checks if the URI starts with `data:`.
2. It splits the header and body.
3. If the header indicates non-base64 encoding, the body is decoded using `decodeURIComponent` and encoded to bytes.
4. If the header indicates base64, the body is decoded using `atob`, and the resulting string is converted into a `Uint8Array`.

## Changing it
### Changing GLB version validation
1. Modify the check inside `GltfReader.readGlb` to accept a different version number instead of strictly checking for `version !== 2`.
2. Update `GltfReader.validateVersion` if the expected version format changes from `2.` to something else.

### Adjusting JSON parsing for glTF
1. Modify `GltfReader.read` to handle non-UTF-8 encoding if the input buffer is not guaranteed to be standard text.
2. Ensure `JSON.parse` is robust against malformed JSON if the input source is untrusted.

## Contracts & pitfalls
- `GltfReader.readGlb` assumes the GLB structure is valid; if `doc` is missing, it throws an error.
- `GltfReader.read` assumes that if `isGltf(buffer)` is true, the content is valid JSON parseable by `JSON.parse`.
- `GltfReader.readGlb` strictly requires the GLB version to be 2, throwing an error otherwise.
- `GltfReader.decodeDataUri` returns `null` if the URI does not start with `data:`.

## Configuration
No configuration.
