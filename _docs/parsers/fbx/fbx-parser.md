## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **fbx-parser.ts** | [parsers/fbx/fbx-parser.ts](/parsers/fbx/fbx-parser.ts) |

This component is responsible for parsing complex FBX file formats into a structured, engine-usable `ModelData` representation. It handles the entire pipeline from raw binary or ASCII buffer ingestion to the construction of the final model, including node hierarchies, geometry, materials, and animation clips. Its primary responsibility is translating the proprietary structure of FBX into standardized engine data types.

This parser acts as a critical data ingestion service within the asset pipeline. It consumes raw FBX data and produces the `ModelData` structure, which is then consumed by rendering and animation systems. It relies heavily on lower-level FBX reading utilities found in [./fbx-reader.ts](/parsers/fbx/fbx-reader.ts) and utilizes components like [../../core/mesh/mesh.md](/core/mesh.md) and [../../core/model/model-data.md](/core/model/model-data.md) to populate its output.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `parseFbx` | Function | Reads an FBX file buffer and converts it into a `ModelData` object, optionally resampling animations at a specified FPS. |
| `FbxParseOptions` | Interface | Configuration options for the parsing process, primarily allowing the user to specify the target frames per second (FPS) for animation resampling. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The parsing process is orchestrated by `parseFbx`, which initializes an `FbxConverter`. The converter first reads global settings and object/connection metadata. It then sequentially reads the node hierarchy (`readNodes`), geometry and skinning data (`readMeshes`), and animation data (`readAnimations`). Mesh construction involves complex vertex generation based on normals and UVs, ensuring unique vertices based on attribute combinations. Animation conversion involves sampling keyframes across all relevant nodes at the target FPS, interpolating values (linear for translation/scale, quaternion math for rotation), and generating `AnimationChannel` arrays.
- **Side Effects:** The code interacts with the console via `console.warn` during settings reading and mesh construction. It does not perform network I/O or filesystem operations beyond processing the input `ArrayBuffer`.
- **Error Handling:** Fallback mechanisms are used extensively, such as providing default values (e.g., `[0.8, 0.8, 0.8]` for diffuse color, `mat4.create()` for missing matrices) when FBX properties are absent. Animation clipping returns `null` if no animation data is found for a stack.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../../animation/animation-clip.md](/animation/animation-clip.md), [../../core/mesh/mesh.md](/core/mesh.md), [../../core/model/model-data.md](/core/model/model-data.md), [./fbx-reader.ts](/parsers/fbx/fbx-reader.ts)