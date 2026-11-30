## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ObjParser | [src/parsers/obj-parser.ts](/src/parsers/obj-parser.ts) |

This component is responsible for parsing the raw text content of Wavefront `.obj` files. Its primary duty is to read geometric data—including vertex positions (`v`), texture coordinates (`vt`), and vertex normals (`vn`)—and convert this unstructured file data into a structured, WebGL-ready format encapsulated within a `MeshData` object.

The `ObjParser` acts as a specialized data ingestion service within the application's asset pipeline. It takes raw file strings and transforms them into optimized, indexed buffers (`outputVertices`, `outputNormals`, `outputUVs`, `outputIndices`) that can be directly consumed by the rendering engine, which relies on structures like [MeshData](/core/mesh.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ObjParser.parse(objContent: string): MeshData` | Method | Parses the entire content of an OBJ file string, returning a consolidated `MeshData` object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The parser iterates over lines of the input string, dispatching parsing based on prefixes (`v`, `vt`, `vn`, `f`). Face data is initially stored with 1-based indices. The `consolidateMeshData` method then maps these raw indices to a unique set of combined (position/UV/normal) entries, creating a single, indexed set of buffers to prevent redundant data storage in the final `MeshData`.
- **Side Effects:** None. The component operates purely on the input string and internal state variables, producing a new data structure.
- **Error Handling:** The parsing logic includes checks for empty lines and comment lines (`#`). Index lookups during consolidation use `!` (non-null assertion) after checking map existence, assuming valid input structure based on the OBJ format. Fallbacks are implemented for missing UVs or Normals by inserting default values (e.g., `(0.0, 0.0)` or `(0.0, 0.0, 0.0)`).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../core/mesh](/core/mesh.md), [./interfaces](/parsers/interfaces.md)