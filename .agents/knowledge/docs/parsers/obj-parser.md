# ObjParser (`src/parsers/obj-parser.ts`)

This file implements the `ObjParser` class responsible for reading raw Wavefront .obj file content and transforming it into a consolidated `MeshData` structure suitable for WebGL rendering.

## Look here to
- How to parse a raw string containing OBJ file data into a renderable `MeshData` object.
- Where the logic for triangulating N-gons from OBJ faces is implemented.
- How vertex, UV, and normal data are consolidated to handle shared geometry across faces.
- How to reset the parser state before processing a new OBJ file string.

## Not here
- The definition of the final `MeshData` structure: see [core/mesh.md](/core/mesh.md).
- The specific interface for a face element: see ./interfaces.md.
- The overall system entry point for file parsing: see [index.md](/index.md).

## How it works
### Parsing OBJ Content
1. The `parse(objContent: string)` method initializes the parser by calling `resetParser()`.
2. It iterates over lines of `objContent`, skipping empty lines or comments (`#`).
3. Based on the line prefix (`v`, `vt`, `vn`, `f`), it calls the corresponding parsing method (`parseVertex`, `parseUV`, `parseNormal`, or `parseFace`) to populate temporary arrays (`tempVertices`, `tempUVs`, `tempNormals`, `tempFaces`).
4. After line iteration, `consolidateMeshData()` is called to process the temporary data into final indexed buffers.
5. Finally, a new `MeshData` instance is constructed using the output buffers and returned.

### Consolidating Mesh Data
1. `consolidateMeshData()` iterates through every face stored in `tempFaces`.
2. For each vertex within a face, it creates a unique key combining the position index, UV index, and normal index (`${posIdx}/${uvIdx}/${normIdx}`).
3. If the key is new, it is added to `uniqueVertexMap`, and the corresponding vertex, UV, and normal data are pushed into the final output arrays (`outputVertices`, `outputUVs`, `outputNormals`). A new index is assigned.
4. The index retrieved from `uniqueVertexMap` is pushed into `outputIndices`.

## Changing it
### Adjusting Face Parsing Logic
1. Modify `parseFace(parts: string[])` to change how indices are extracted from the `v/vt/vn` format strings.
2. If changing index extraction, ensure the fallback logic for missing UVs or Normals (using `-1`) is updated consistently.
3. Verify that the triangulation loop correctly handles the resulting `face.positions.length` to prevent out-of-bounds errors in `tempFaces.push()`.

### Changing Vertex Data Storage
1. Modify `parseVertex(parts: string[])` to accept or store different data types (e.g., quaternions instead of `vec3`).
2. Update the corresponding index calculation in `consolidateMeshData()` to match the new data structure size (e.g., changing `posIdx * 3 + 0` if the vertex structure changes).

## Contracts & pitfalls
- The parser assumes 1-based indexing in OBJ files (`f` lines) and converts these to 0-based indices internally by subtracting 1.
- `consolidateMeshData` relies on the assumption that `tempVertices`, `tempUVs`, and `tempNormals` are populated sequentially and correctly correspond to the indices used in `tempFaces`.
- When a UV or Normal is missing (`-1` in `ObjFace`), the parser substitutes a default value (e.g., `(0.0, 0.0)` for UVs or `(0.0, 0.0, 0.0)` for Normals) in the final output buffers.
- The `parseFace` method explicitly triangulates N-gons into sets of three indices; this behavior is fixed unless modified.

## Configuration
No configuration.
