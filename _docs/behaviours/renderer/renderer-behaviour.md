## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| RendererBehaviour | [behaviours/renderer/renderer-behaviour.ts](/behaviours/renderer/renderer-behaviour.ts) |

This component serves as the core rendering engine behaviour, responsible for managing the entire drawing pipeline for entities within the scene. Its primary responsibility is to handle the low-level interaction with the WebGL context, managing state changes like depth testing, blending, and face culling, while orchestrating the drawing of meshes using shaders.

It functions as a specialized service within the application architecture, inheriting from [EntityBehaviour](/behaviours/entity-behaviour.md) and implementing [IRendererBehaviour](/interfaces/renderer-behaviour.md). It integrates rendering primitives, camera data, and material properties to translate 3D scene data into 2D pixel output on a canvas or off-screen texture.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RendererBehaviour` | Class | The base class for all renderer behaviours, responsible for drawing meshes to the canvas. |
| `RendererBehaviour.instanciate` | Static Method | A factory method to create a new instance of `RendererBehaviour` given a WebGL2RenderingContext. |
| `drawPrimitiveType` | Property | Defines the GLPrimitiveType used for drawing the mesh (e.g., LINES, TRIANGLES). |
| `mesh` | Property | The `Mesh` object containing the geometry data to be rendered. |
| `shader` | Property | The `Shader` program used for rendering the mesh. |
| `enableCullFace` | Property | Boolean flag to enable or disable face culling. |
| `enableDephTest` | Property | Boolean flag to enable or disable depth testing. |
| `enableBlend` | Property | Boolean flag to enable or disable blending. |
| `writeToDephBuffer` | Property | Boolean flag determining if the depth buffer should be written to. |
| `cullFace` | Property | Specifies the face culling mode (`CullFace`). |
| `dephMode` | Property | Specifies the depth testing function (`DephFunction`). |
| `faceWinding` | Property | Specifies the face winding order (`FaceWinding`). |
| `blendMode` | Property | Defines the blending factors (`BlendingMode`) used during rendering. |
| `renderLayer` | Property | Defines the rendering pass layer (`RenderLayer`). |
| `castShadows` | Property | Boolean flag indicating if the renderer should cast shadows. |
| `setRenderTarget` | Method | Configures the WebGL context to render to a specific texture, creating or reusing the necessary Framebuffer Object (FBO) and depth buffer. |
| `clearRenderTarget` | Method | Unbinds the current render target and restores the viewport to the main canvas dimensions. |
| `startPass` | Method | Initiates a rendering pass to a specified texture, setting up the render target and clearing its contents. |
| `endPass` | Method | Concludes the current rendering pass, switching rendering back to the default framebuffer. |
| `toJsonObject` | Method | Serializes the renderer's current state (including shader and mesh data) into a `JsonSerializedData` object. |
| `fromJson` | Method | Deserializes the renderer's state from a `JsonSerializedData` object, reconstructing the shader and mesh. |
| `drawPoint` | Method | Draws a single point at specified 3D coordinates using the current shader, temporarily setting the primitive type to POINTS. |
| `drawLine` | Method | Draws a line segment between two specified 3D coordinates using the current shader, temporarily setting the primitive type to LINES. |
| `draw` | Method | Executes the main rendering draw call for the associated mesh using the configured shader. |
| `beforeRender` | Method | Hook called before rendering passes, used for updates like skinned mesh joint matrix calculations. |
| `worldBounds` | Method | Calculates and returns the world-space bounding sphere of the rendered geometry for frustum culling. |
| `update` | Method | Updates the renderer's internal state, primarily incrementing the internal time counter. |
| `setGl` | Method | Sets the underlying WebGL2RenderingContext for the behaviour. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component manages rendering state by calling `setGlSettings()` to configure WebGL states (depth, blend, cull). It uses `setCameraMatrices()` and `setModelWorldMatrices()` to pass necessary transformation data to the active shader. Drawing is performed via `drawElements` or specialized methods like `drawPoint`/`drawLine` which temporarily manage vertex buffer uploads. Off-screen rendering is managed by `setRenderTarget`, which creates/attaches FBOs and renderbuffers.
- **Side Effects:** Mutates the global WebGL state via `this._gl` calls (e.g., `bindFramebuffer`, `enable`, `viewport`). It reads and writes to external state managed by `CanvasViewport` and `Camera`.
- **Error Handling:** Checks for null or uninitialized states (`!this._gl`, `!this.shader`) before executing critical rendering methods. `setRenderTarget` checks the framebuffer status using `checkFramebufferStatus` and logs an error if it is not complete.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [Vector3](/core/vector3.md), [CanvasViewport](/core/canvas-viewport.md), [Mesh](/core/mesh.md), [ObjectInstanciator](/core/object-instanciator.md), [Camera](/entities/camera.md), [FaceWinding](/enums/face-winding.md), [RenderLayer](/enums/render-layer.md), [GLPrimitiveType](/enums/gl-primitive-type.enum.md), [BlendingDestinationFactor](/enums/gl/blend.enum.md), [BlendingSourceFactor](/enums/gl/blend.enum.md), [CullFace](/enums/gl/cull-face.enum.md), [DephFunction](/enums/gl/deph-function.enum.md), [ShaderUniformsEnum](/enums/shader-uniforms.enum.md), [BlendingMode](/interfaces/blend-mode.md), [JsonSerializedData](/interfaces/json-serialized-data.md), [IRendererBehaviour](/interfaces/renderer-behaviour.md), [ColorMaterial](/materials/color-material.md), [Shader](/shaders/shader.md), [localBoundingSphere](/core/render/culling/culling.md), [Sphere](/core/render/culling/culling.md), [transformSphere](/core/render/culling/culling.md), [EntityBehaviour](/behaviours/entity-behaviour.md)