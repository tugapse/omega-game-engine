# ObjParser (`src/parsers/obj-parser.ts`)

This class is responsible for reading the raw text content of a Wavefront .obj file and transforming it into a structured `MeshData` object suitable for WebGL rendering.

## Look here to
- how to parse an OBJ file string into a `MeshData` object
- what the internal structure of `tempVertices`, `tempNormals`, and `tempUVs` represents during parsing
- how to ensure vertex data is correctly consolidated when multiple faces share the same vertex attributes
- how to handle N-gons in the OBJ file by triangulating them

## Not here
- The definition of `MeshData` itself: see [core/mesh.md](/core/mesh.md).
- The definition of `ObjFace` structure: see ./interfaces.md.
- The overall entry point for mesh loading: see [index.md](/index.md).

## How it works
### Parsing the OBJ content
1. The `parse(objContent: string)` method initializes the parser by calling `resetParser()`.
2. It iterates over each line of the input `objContent`, skipping empty lines or lines starting with '#'.
3. It checks the line's prefix ('v', 'vt', 'vn', 'f') and calls the corresponding parsing method (`parseVertex`, `parseUV`, `parseNormal`, or `parseFace`).
4. After iterating through all lines, `consolidateMeshData()` is called to process the temporary data.
5. Finally, a new `MeshData` instance is constructed using the resulting `outputVertices`, `outputNormals`, `outputUVs`, and `outputIndices`.

### Consolidating Mesh Data
1. `consolidateMeshData()` iterates through every face stored in `tempFaces`.
2. For each vertex within a face, it constructs a unique key combining the position index, UV index, and normal index (`posIdx/uvIdx/normIdx`).
3. It checks `uniqueVertexMap` to see if this specific combination has been seen.
4. If new, the vertex data (position, UV, normal) is extracted from the temporary arrays and pushed into the respective `output*` arrays, and a new index is assigned to `currentOutputIndex`.
5. The index retrieved from `uniqueVertexMap` is pushed into `outputIndices`.

## Changing it
### Adjusting how N-gons are triangulated
1. Modify the loop within `parseFace(parts: string[])` that iterates from `i = 1` to `face.positions.length - 1`.
2. Adjust the logic inside this loop to implement a different triangulation strategy if the current fan triangulation is insufficient.
3. Ensure that the logic for handling missing UVs or Normals within the triangulation loop remains consistent with the fallback logic in `parseFace`.

### Changing the fallback for missing attributes
1. Locate the `else` blocks within `parseUV` and `parseNormal` (or within `parseFace`'s logic).
2. Modify the default values pushed (e.g., `vec2.fromValues(0.0, 0.0)` or `[-1, -1, -1]`) to reflect new default behaviors when an attribute is missing in the OBJ line.

## Contracts & pitfalls
- The `parse` method assumes the input `objContent` is a valid string representation of an OBJ file; malformed lines will be skipped or may lead to incorrect data if parsing fails silently.
- The `consolidateMeshData` relies on the indices stored in `tempFaces` correctly mapping to the raw data stored in `tempVertices`, `tempUVs`, and `tempNormals`.
- When an attribute (UV or Normal) is missing for a vertex, the code inserts a specific placeholder value (e.g., `(0.0, 0.0)` for UVs, or `(0.0, 0.0, 0.0)` for Normals) into the output buffers.
- Face indices in the OBJ file are 1-based, and the parser correctly converts them to 0-based indices (`indices[i] - 1`).

## Configuration
No configuration.
