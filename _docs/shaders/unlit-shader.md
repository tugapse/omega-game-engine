## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| UnlitShader | [src/shaders/unlit-shader.ts](/src/shaders/unlit-shader.ts) |

This component provides a specialized shader implementation designed exclusively for rendering objects using an unlit material. Its primary responsibility is to manage and apply the necessary rendering parameters—such as color, UV scaling/offset, and the main texture—to the underlying WebGL context during the drawing phase.

Architecturally, `UnlitShader` inherits from [Shader](/src/shaders/shader.md) and acts as a concrete implementation within the rendering pipeline. It utilizes data from the associated [UnlitMaterial](/src/materials/unlit-material.md) to configure the shader uniforms, ensuring that rendering logic is decoupled from material properties.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `UnlitShader.instanciate` | Static Method | Creates a new instance of `UnlitShader` using the provided WebGL2 rendering context and unlit material. |
| `UnlitShader` | Class | Represents the unlit shader, inheriting from `Shader`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `loadDataIntoShader` method is responsible for synchronizing the material's state with the shader uniforms. It sets color, UV scale, and UV offset. It also manages the loading state of the main texture: if the texture is not loaded, it initiates asynchronous loading and draws a white texture placeholder until it is ready; otherwise, it binds the loaded texture to texture unit 0. The `release` method ensures the main texture is unbound from the material upon destruction.
- **Side Effects:** Mutates external state by interacting directly with the `WebGL2RenderingContext` (`gl`), creating and binding textures, and managing the `loading` flag.
- **Error Handling:** Fallback logic exists in `loadDataIntoShader` to bind a white texture to texture unit 0 if the material's main texture is not yet loaded, preventing rendering artifacts from missing texture bindings.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [ShaderUniformsEnum](/src/enums/shader-uniforms.enum.md), [UnlitMaterial](/src/materials/unlit-material.md), [Shader](/src/shaders/shader.md), [ShaderSources](/src/shaders/shader-sources.md)