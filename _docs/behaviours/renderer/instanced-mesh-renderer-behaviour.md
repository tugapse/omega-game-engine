## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| InstancedMeshRendererBehaviour | [src/behaviours/renderer/instanced-mesh-renderer-behaviour.ts](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.ts) |

This component is responsible for rendering a single mesh geometry multiple times in a single draw call, known as instancing. It manages the per-instance data—such as position, rotation, scale, tint, and phase—which is uploaded to the GPU buffer. This technique is crucial for performance optimization when rendering large quantities of identical or near-identical objects (like grass clumps or trees) without incurring the CPU overhead of issuing separate draw calls for every single instance.

It functions as a specialized renderer behavior, inheriting from [MeshRendererBehaviour](/src/behaviours/renderer/mesh-renderer-behaviour.ts). It integrates into the rendering pipeline by providing the necessary instanced buffer and count to the rendering system, allowing the GPU to handle the iteration over the instances efficiently.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| InstancedMeshRendererBehaviour | Class | Manages the rendering of multiple instances of a mesh. |
| setInstances | Method | Sets the instance data array and calculates the total number of instances to draw. |
| instanceTotal | Getter | Returns the total number of instances loaded for rendering. |
| instancesDrawn | Getter | Returns the actual number of instances that will be drawn, respecting `drawCount`. |
| deformationVersion | Getter | Returns the internal version number used to track changes in instance data. |
| instancing | Getter | Returns an object containing the WebGLBuffer and the count of instances to draw, used for passes like shadows. |
| worldBounds | Method | Calculates the world-space bounding sphere for all instances based on the parent's transformation. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component maintains an instance data buffer (`data`) and manages its upload to a `WebGLBuffer` (`buffer`) on the GPU. When `setInstances` is called, it updates the version and checks if the bounds calculation is necessary. The `upload` method ensures data is only sent to the GPU if the instance version has changed. The `issueDraw` method uses `bindInstances` and `unbindInstances` to configure the shader and execute `gl.drawElementsInstanced` using the calculated `instancesDrawn` count.
- **Side Effects:** Mutates the internal state (`data`, `buffer`, `uploaded`, `version`). Interacts directly with the WebGL context (`this._gl`) to create, bind, and delete buffers.
- **Error Handling:** The `instancing` getter returns `null` if the instance data is not set (`!this.total`). The `issueDraw` method includes checks to ensure the shader, count, and buffer are available before attempting to draw.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Float32Array`, `WebGLBuffer`, `WebGL2RenderingContext` (via context injection).
- **Internal:** [../../core/render/instancing](/src/core/render/instancing.ts), [../../core/render/culling](/src/core/render/culling.ts), [./mesh-renderer-behaviour](/src/behaviours/renderer/mesh-renderer-behaviour.ts).