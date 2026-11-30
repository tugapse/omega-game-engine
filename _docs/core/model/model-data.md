## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| SkinnedMeshData, ModelNode, ModelSkin, ModelMaterial, ModelImage, ModelData, ModelPartKind, parseModelPartUri, modelPartUri | [src/core/model/model-data.ts](/src/core/model/model-data.ts) |

This component defines the core data structures necessary for representing complex 3D models loaded from external formats like FBX or glTF. It encompasses structures for nodes, meshes (including skinned meshes), materials, animations, and associated images, providing a unified, engine-agnostic representation of imported assets.

This file serves as the central data model layer for asset loading. It defines how disparate parts of a model—such as geometry, skeletal rigging, and textures—are logically grouped and referenced within the main [ModelData](/src/core/model/model-data.ts) structure. It also provides utility functions for parsing URI fragments used to locate specific parts of a loaded model.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SkinnedMeshData` | Class | Extends `MeshData` to include joint indices and weights required for skeletal animation. |
| `ModelNode` | Interface | Represents a single transformable node within a model hierarchy. |
| `ModelSkin` | Interface | Defines the skeletal structure, including joint indices and inverse bind matrices for a mesh. |
| `ModelMaterial` | Interface | Describes the rendering properties of a surface, including color and texture references. |
| `ModelImage` | Interface | Represents an image resource, either embedded or referenced externally. |
| `ModelData` | Interface | The root container holding all components of a loaded model (nodes, meshes, skins, etc.). |
| `ModelPartKind` | Type | Enumerates the possible types of parts referenced by a URI fragment ('mesh', 'skin', 'anim', 'image'). |
| `parseModelPartUri` | Function | Parses a URI string (e.g., `asset://id#mesh/0`) into its constituent model URI, part kind, and index. |
| `modelPartUri` | Function | Constructs a full URI string from a base model URI, a specified part kind, and an index. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component primarily defines data structures (interfaces and classes) to hold model data. The functions `parseModelPartUri` and `modelPartUri` implement string manipulation logic using regular expressions to correctly segment and reconstruct URIs based on a `#kind/index` pattern.
- **Side Effects:** None. The component is purely declarative, defining data shapes and utility functions for parsing strings.
- **Error Handling:** `parseModelPartUri` returns `null` if the input URI does not contain a hash or if the segment following the hash does not match the expected `kind/index` pattern.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `mat4`, `quat`, `vec3`).
- **Internal:** [MeshData](/src/core/model/model-data.ts) (Inherited by `SkinnedMeshData`), [AnimationClip](/src/core/animation/animation-clip.ts) (Imported by `ModelData`).