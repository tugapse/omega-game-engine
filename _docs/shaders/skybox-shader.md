## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SkyboxShader** | [src/shaders/skybox-shader.ts](/src/shaders/skybox-shader.ts) |

This component provides the specialized shader implementation required for rendering a skybox using a cubemap texture. Its primary responsibility is to manage the rendering pipeline for the sky environment, incorporating complex visual effects like sun, moon, clouds, and stars based on configurable properties.

It functions as a specialized shader implementation inheriting from [Shader](/src/shaders/shader.md). It integrates material properties from [CubemapMaterial](/src/materials/cubemap-material.md) and exposes numerous configurable properties (sun, moon, clouds, stars) that are translated into shader uniforms during data loading.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SkyboxShader` | Class | A shader designed specifically for rendering skyboxes using a cubemap texture. |
| `SkyboxShader.instanciate` | Static Method | Creates a new instance of `SkyboxShader`, requiring the rendering context and associated cubemap material. |
| `material` | Property | The `SkyboxMaterial` instance associated with this shader. |
| `sun` | Property | Configuration object for sun rendering parameters. |
| `moon` | Property | Configuration object for moon rendering parameters. |
| `clouds` | Property | Configuration object for cloud rendering parameters. |
| `stars` | Property | Configuration object for star rendering parameters. |
| `initialize()` | Method | Overrides the base initialization to set specific vertex and fragment shader source URIs. |
| `loadDataIntoShader()` | Method | Loads properties from the associated material and internal configuration objects into the shader uniforms. |
| `setTexture()` | Method | Binds a `CubemapTexture` to a specified uniform location in the shader program. |
| `release()` | Method | Unbinds the main texture associated with the material. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `loadDataIntoShader` method is central, iterating through the `material` and the nested configuration objects (`sun`, `moon`, `clouds`, `stars`) to map their respective properties (vectors, colors, floats, integers) to the appropriate uniforms defined in the shader. The `initialize` method ensures the correct shader source files (`ShaderSources.frag.skybox` and `ShaderSources.vertex.skybox`) are loaded.
- **Side Effects:** Interacts with the WebGL2 rendering context (`gl`) to set uniforms and manage texture binding. It performs asynchronous loading of the cubemap texture if it is not already loaded.
- **Error Handling:** The `loadDataIntoShader` method includes a check (`if (!this.material) return;`) to prevent execution if the material is not set.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [Vector3](/src/core.md), [Color](/src/core.md), [ShaderUniformsEnum](/src/enums.md), [CubemapMaterial](/src/materials/cubemap-material.md), [SkyboxMaterial](/src/materials/skybox-material.md), [CubemapTexture](/src/textures/cubemap-texture.md), [Shader](/src/shaders/shader.md), [ShaderSources](/src/shaders/shader-sources.md).