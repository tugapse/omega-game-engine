# CubemapFile (`src/textures/cubemap-file.ts`)

This file defines the structure and provides static methods for reading and writing cubemap files, which are structured JSON objects containing image URIs for six defined sides.

## Look here to
- determine the exact structure required for a cubemap file when writing it out
- check if a given byte array contains a valid cubemap file signature
- understand the fixed geometric definitions (axes, faces) for the six cubemap sides
- find out how to safely parse a cubemap file string, including version checks

## Not here
- The primary engine execution flow: this is a utility for file serialization/deserialization.
- Details on how the resulting image URIs are used by rendering systems.

## How it works
### Reading a cubemap file
1. `CubemapFile.read(text)` is called with a string.
2. The string is parsed using `JSON.parse(text)`.
3. It checks if `file?.format` matches `CubemapFile.FORMAT`. If not, it throws an error.
4. It checks if `file.version` is greater than `CubemapFile.VERSION`. If so, it throws an error.
5. `CubemapFile.known(file.data?.sides ?? {})` is called to filter and return the `CubemapImages`.

### Writing a cubemap file
1. `CubemapFile.write(images)` is called with a `CubemapImages` object.
2. `CubemapFile.known(images)` is called to process the input images.
3. A JSON object containing `format`, `version`, and the processed `data.sides` is constructed.
4. This object is serialized to a string using `JSON.stringify` with an indentation of 2.

### Checking file signature
1. `CubemapFile.is(bytes)` is called with a `Uint8Array`.
2. The first 200 bytes are decoded into a string.
3. It checks if the string starts with whitespace followed by `{` AND includes `"${CubemapFile.FORMAT}"`.

## Changing it
### Modifying the cubemap file format or version
1. Update `CubemapFile.FORMAT` or `CubemapFile.VERSION` in `src/textures/cubemap-file.ts`.
2. If changing the format, ensure any consuming code (e.g., in `engine.ts`) is updated to handle the new format string.

### Altering the geometric definition of a cubemap side
1. Modify the `CUBEMAP_SIDES` array in `src/textures/cubemap-file.ts`.
2. Ensure that any system relying on the fixed face ordering (e.g., OpenGL texture binding logic) is aware of the change in `face` numbers.

## Contracts & pitfalls
- The `read` method strictly enforces that the input JSON must contain `CubemapFile.FORMAT` and a version less than or equal to `CubemapFile.VERSION`.
- `CubemapFile.known` only accepts string values for side IDs; any other type in the input `sides` object is ignored.
- The geometric definitions in `CUBEMAP_SIDES` define the fixed relationship between world axes and texture coordinates; changing these breaks assumptions in rendering logic.

## Configuration
No configuration.
