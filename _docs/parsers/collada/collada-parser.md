## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ColladaParser | [src/parsers/collada/collada-parser.ts](/src/parsers/collada/collada-parser.ts) |

This component is responsible for parsing COLLADA (.dae) files, which are common interchange formats for 3D models. Its primary responsibility is to ingest the raw XML content of a COLLADA document and transform it into a structured, engine-ready `ModelData` object. This process involves interpreting nodes, geometry primitives, materials, skinning data, and animation clips.

This parser acts as a specialized data ingestion service within the application's asset pipeline. It consumes raw text input and builds the complex `ModelData` structure, which is then used by other systems, such as the rendering engine or animation controllers, to represent the loaded 3D asset. It relies heavily on utility functions from [../xml](/../xml.md) and data structures from [../../core/model/model-data.md](/../../core/model/model-data.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `isCollada` | Function | Checks if a given `ArrayBuffer` buffer contains the signature of a COLLADA document by checking for the `<COLLADA` tag. |
| `parseCollada` | Function | Parses the entire XML string content of a COLLADA document and returns the resulting `ModelData` object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The parsing logic is encapsulated within the `ColladaConverter` class. It first indexes all XML elements by ID. The `convert` method initiates the parsing by reading the asset unit scale and scene structure. It recursively reads nodes, attaching geometry primitives (which are cached by ID) and processing skinning information if present. Materials are resolved by looking up symbols, and animations are extracted by traversing the library animations, decomposing matrix data into separate translation, rotation, and scale channels.
- **Side Effects:** The component mutates the internal `ModelData` structure (`this.model`) by pushing nodes, meshes, skins, materials, and images into arrays as it parses the XML.
- **Error Handling:** It includes checks for missing elements (e.g., using `xmlChild` with nullish coalescing) and issues warnings when certain expected data (like `up_axis` in the asset or unresolvable joints) is missing or unexpected.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../../animation/animation-clip.md](/../../animation/animation-clip.md), [../../core/mesh.md](/../../core/mesh.md), [../../core/model/model-data.md](/../../core/model/model-data.md), [../xml.md](/../xml.md)