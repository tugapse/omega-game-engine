## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| SkyboxRenderer | /behaviours/renderer/skybox-renderer.ts |

This component is a specialized renderer responsible for drawing a skybox, which simulates a distant background environment using a large cube primitive textured with a cubemap. It extends the base rendering functionality provided by [MeshRendererBehaviour](/behaviours/renderer/mesh-renderer-behaviour.md) to handle the unique rendering requirements of a skybox, such as specific depth testing and face culling.

Architecturally, [SkyboxRenderer](/behaviours/renderer/skybox-renderer.ts) functions as a specialized rendering service within the engine's rendering pipeline. It utilizes core engine resources like [Resources](/core/resources/resources.md) to load textures, relies on [Camera](/entities/camera.md) data for view matrices, and interacts with rendering primitives like [CubePrimitive](/primitives/cube-primitive.md) and shaders like [SkyboxShader](/shaders/skybox-shader.md) to execute its drawing logic during the main render loop.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| SkyboxRenderer | Class | A specialized renderer for drawing a skybox, extending MeshRendererBehaviour. |
| SkyboxRenderer.instanciate | Static Method | Creates a new instance of the SkyboxRenderer using the provided WebGL2RenderingContext. |
| SkyboxRenderer.material | Getter | Returns the associated SkyboxMaterial instance used by the shader. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The renderer initializes by setting up a large [CubePrimitive] and associating it with a [SkyboxShader] and [SkyboxMaterial]. During rendering, it enforces specific WebGL settings by calling `cullFace(FRONT)` and setting `depthFunc(LEQUAL)`. The `setCameraMatrices` method calculates the MVP matrix by taking the camera's view matrix, zeroing out its translation components, and combining it with the projection and model matrices to ensure the skybox remains centered relative to the camera's view direction.
- **Side Effects:** Mutates external state by setting WebGL context configuration (`_gl.cullFace`, `_gl.depthFunc`) and by updating the shader uniforms (`this.shader.setMat4`). It also asynchronously fetches resources via `Resources.for(this._gl).getWhiteCubemap()`.
- **Error Handling:** The `draw` and `setShaderVariables` methods include checks (`if (!this.shader?._shaderProgram)`) to prevent execution if the shader program has not been successfully initialized.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [Resources](/core/resources/resources.md), [Camera](/entities/camera.md), [RenderLayer](/enums/render-layer.md), [ShaderUniformsEnum](/enums/shader-uniforms-enum.md), [SkyboxMaterial](/materials/skybox-material.md), [CubePrimitive](/primitives/cube-primitive.md), [SkyboxShader](/shaders/skybox-shader.md), [MeshRendererBehaviour](/behaviours/renderer/mesh-renderer-behaviour.md)