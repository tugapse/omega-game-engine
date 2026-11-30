## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| MtlParser | [parsers/mtl-parser.ts](/parsers/mtl-parser.ts) |

This component is responsible for parsing the textual content of Wavefront .mtl (Material Template Library) files. Its primary responsibility is to ingest raw string data representing material definitions and transform it into a structured, usable data format, specifically `ParsedMtlData`.

The `MtlParser` acts as a dedicated data ingestion service within the application's asset pipeline. It consumes raw file content and populates the structured material data, which can then be utilized by rendering or asset management systems, potentially interacting with other components like those defined in [./interfaces.md](/parsers/interfaces.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| MtlParser | Class | Provides methods to parse MTL content and manage the parsing state. |
| parse(mtlContent: string): ParsedMtlData | Method | Parses the entire content string of an MTL file, returning an object containing all defined materials keyed by name. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The parser iterates over lines of the input string, skipping comments and empty lines. It uses a switch statement based on the line prefix (`newmtl`, `Ns`, `Ka`, etc.) to dispatch parsing logic. It maintains a `currentMaterial` state, accumulating properties until a new material name is encountered. Numeric and color properties are parsed using `parseFloat`, and texture maps are extracted as strings.
- **Side Effects:** None. The component operates purely on the input string and mutates its internal state (`parsedMaterials`, `currentMaterial`).
- **Error Handling:** Fallback mechanisms exist for parsing failures (e.g., `isNaN` checks prevent invalid numeric values from corrupting the material object). If `currentMaterial` is null during property setting, the operation is silently skipped.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [./interfaces.md](/parsers/interfaces.md)