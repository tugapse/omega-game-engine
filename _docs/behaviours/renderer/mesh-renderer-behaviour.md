## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **MeshRendererBehaviour** | [behaviours/renderer/mesh-renderer-behaviour.ts](/behaviours/renderer/mesh-renderer-behaviour.ts) |

This component is responsible for rendering mesh-based objects within the scene, providing advanced rendering capabilities such as support for normal maps, specular maps, roughness maps, ambient occlusion (AO), and emissive maps. It extends the base `RendererBehaviour` to encapsulate the specific logic required for complex, physically-based rendering pipelines involving shadow mapping and fog effects.

It functions as a specialized rendering service within the application's rendering pipeline. It consumes data from the object's mesh, camera state, and scene properties (like [SceneFog](/core/scene-fog.md)) to correctly configure and execute the rendering pass using WebGL2.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `MeshRendererBehaviour` | Class | A renderer for mesh-based objects that supports normal maps, lighting, and shadow mapping. Extends `RendererBehaviour`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `draw()` method orchestrates the rendering process. It first checks for the presence of a mesh and shader. If the shader is an instance of [LitShader](/shaders/lit-shader.md), it sets shadow-related uniforms and calls `setShaderVariables()`. Otherwise, it retrieves world matrix locations. It then sets the view matrix and applies fog parameters if enabled. The `initializeShader()` method sets up necessary buffers for tangent, bitangent, and normal data. Map binding logic in `setNormalMapsInformation()` ensures that texture uniforms are correctly linked, using cached 1x1 fallback textures if material maps are missing.
- **Side Effects:** Mutates external state by interacting directly with the `WebGL2RenderingContext` (`_gl`) to create, bind, and configure textures and buffers. It reads state from `this.parent.scene` to access [SceneFog](/core/scene-fog.md).
- **Error Handling:** The `draw()` method includes an early exit if `this.mesh` or `this.shader?._shaderProgram` is null. The `getDefaultTexture` method handles the creation of fallback textures when map data is absent.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:**
    - [../../core](/core/scene-fog.md)
    - [../../entities](/entities/camera.md)
    - [../../enums](/enums/enums.md)
    - [../../materials](/materials/lit-material.md)
    - [../../shaders](/shaders/lit-shader.md)
    - [./renderer-behaviour](/behaviours/renderer/renderer-behaviour.md)
    - [../../core/render/pass/shadow-atlas-pass](/core/render/pass/shadow-atlas-pass.md)