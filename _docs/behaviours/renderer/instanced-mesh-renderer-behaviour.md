## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| InstancedMeshRendererBehaviour | [behaviours/renderer/instanced-mesh-renderer-behaviour.ts](/behaviours/renderer/instanced-mesh-renderer-behaviour.ts) |

This component is responsible for rendering a single mesh multiple times in a single draw call, known as instancing. It manages the necessary per-instance data (such as position, rotation, scale, tint, and phase) and uploads this data to the GPU buffer efficiently. It supports advanced visual effects like wind deformation and directional shading based on instance properties.

This behaviour extends [MeshRendererBehaviour](/behaviours/renderer/mesh-renderer-behaviour.md) and acts as a specialized rendering controller within the engine's rendering pipeline. It interfaces with core rendering utilities like [instancing](/core/render/instancing.md) and [culling](/core/render/culling.md) to manage data submission and visibility checks before issuing the final instanced draw command.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| InstancedMeshRendererBehaviour | Class | Manages the rendering of multiple instances of a mesh. |
| setInstances | Method | Sets the instance data (`Float32Array`) and calculates the total number of instances to render. |
| instanceTotal | Getter | Returns the total number of instances loaded for rendering. |
| instancesDrawn | Getter | Returns the actual number of instances to be drawn, respecting `drawCount` limits. |
| deformationVersion | Getter | Returns the current version number of the instance data, used for change detection. |
| instancing | Getter | Returns an object containing the GPU buffer and the count of instances to draw, necessary for other rendering passes (e.g., shadows). |
| worldBounds | Method | Calculates the world-space bounding sphere of the instanced mesh, leveraging the parent's transformation. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component maintains an internal `Float32Array` (`data`) holding instance attributes. When `setInstances` is called, it updates the data and increments a `version`. The `upload` method checks if the `version` has changed; if so, it uploads the relevant slice of `data` to a persistent `WebGLBuffer` (`buffer`) using `gl.DYNAMIC_DRAW`. The `issueDraw` method uses `bindInstances` and `drawElementsInstanced` to execute the rendering command, passing specific uniforms (`u_wind`, `u_tipShade`, etc.) if the associated properties are set.
- **Side Effects:** Mutates external state by creating and managing a `WebGLBuffer` via the underlying `WebGL2RenderingContext` (`this._gl`). It calls `gl.deleteBuffer` in `destroy` to clean up GPU resources.
- **Error Handling:** The `issueDraw` method includes checks (`if (!shader || !count || !buffer || !program) return;`) to prevent drawing if necessary resources (shader, count, buffer, program) are unavailable.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:**
    - [../../core/render/instancing](/core/render/instancing.md)
    - [../../core/render/culling](/core/render/culling.md)
    - [./mesh-renderer-behaviour](/behaviours/renderer/mesh-renderer-behaviour.md)