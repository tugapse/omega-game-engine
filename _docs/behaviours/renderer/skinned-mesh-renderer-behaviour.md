## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| SkinnedMeshRendererBehaviour | [behaviours/renderer/skinned-mesh-renderer-behaviour.ts](/behaviours/renderer/skinned-mesh-renderer-behaviour.ts) |

This component is responsible for rendering 3D meshes that are deformed by a skeletal structure, utilizing linear blend skinning performed on the GPU. It manages the loading of mesh data and associated skinning information (bones and bind poses) from model files, ensuring the geometry is correctly prepared for deformation.

It functions as a specialized renderer behaviour, inheriting from [MeshRendererBehaviour](/behaviours/renderer/mesh-renderer-behaviour.ts). It integrates deeply into the rendering pipeline by managing the joint transformation data—which is written to a texture—before the geometry pass, allowing the shaders to apply the necessary bone transformations during rendering.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| SkinnedMeshRendererBehaviour | Class | Draws a mesh deformed by a skeleton. Manages loading mesh and skin data, and updates the joint texture each frame. |
| jointTexture | Getter | Returns the WebGLTexture containing the current joint matrices, or null if not loaded. |
| serializesMesh | Getter | Returns `false`, indicating that the mesh data is sourced from the model file and not stored directly in the scene. |
| whenLoaded | Method | Returns a Promise that resolves when the mesh and skin data have been successfully loaded. |
| deformationVersion | Getter | Returns the current version number of the deformation state, used for rendering synchronization. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component loads mesh and skin data asynchronously. It calculates `jointReach` based on vertex weights and bone positions. In `beforeRender`, it resolves the current bone transforms, computes the required joint matrices ($\text{inverse}(\text{meshWorld}) \times \text{boneWorld} \times \text{inverseBind}$), and updates the `jointData` buffer, which is then uploaded to the `_jointTexture` via `texSubImage2D`. The `worldBounds` method calculates the bounding sphere based on the maximum reach of the bones scaled by the parent's model matrix.
- **Side Effects:** Mutates external state by interacting directly with the WebGL2RenderingContext (`this._gl`) to create, bind, and update textures (`_jointTexture`). It also reads data from the global `Resources` system.
- **Error Handling:** Catches loading errors during initialization, logging them to the console via `console.error`. It throws errors if `meshUri` or `skinUri` do not conform to the expected model part URI structure.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (mat4, vec3)
- **Internal:** [culling/maxScale](/core/render/culling.md), [culling/Sphere](/core/render/culling.md), [transform/Transform](/core/transform.md), [resources/Resources](/core/resources/resources.md), [model/ModelData](/core/model/model-data.md), [model/SkinnedMeshData](/core/model/model-data.md), [enums/ShaderUniformsEnum](/enums/shader-uniforms.enum.md), [interfaces/JsonSerializedData](/interfaces/json-serialized-data.md), [core/render/pass/shadow-atlas-pass/ShadowAtlasPass](/core/render/pass/shadow-atlas-pass.md), [behaviours/renderer/mesh-renderer-behaviour/MeshRendererBehaviour](/behaviours/renderer/mesh-renderer-behaviour.ts)