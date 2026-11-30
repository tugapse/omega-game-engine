## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| Parsers Interfaces | [src/parsers/interfaces.ts](/src/parsers/interfaces.ts) |

This component defines the core data structures and interfaces necessary for handling geometric and material data parsed from standard 3D file formats like OBJ and MTL. It establishes a contract for how raw, file-specific data is transformed into a unified, application-ready format suitable for rendering pipelines.

These interfaces serve as the primary data model layer for asset loading within the engine. They act as the standardized input structure for downstream systems, such as the rendering module, which consumes the consolidated data defined in [ParsedObjData](/src/parsers/interfaces.ts) and the material properties defined in [MtlMaterial](/src/parsers/interfaces.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ParsedObjData` | Interface | Represents the consolidated mesh data parsed from an OBJ file, ready for use in a graphics API like WebGL. |
| `ObjFace` | Interface | Represents a single face (polygon) as defined in the OBJ file, storing 0-based indices to original vertex, UV, and normal lists. |
| `MtlMaterial` | Interface | Represents a single material definition parsed from an MTL file, including properties like color, shininess, and texture map paths. |
| `ParsedMtlData` | Interface | Holds a collection of materials parsed from an MTL file, mapped by their material names. |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** None