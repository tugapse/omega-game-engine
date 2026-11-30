## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| LitShader | [src/shaders/lit-shader.ts](/src/shaders/lit-shader.ts) |

This component implements the `LitShader`, which inherits from the base `Shader` class to handle the rendering logic for materials that utilize a standard physically-based lighting model. Its primary responsibility is to manage the shader program lifecycle, load necessary uniforms from the associated `LitMaterial`, and correctly bind various textures required for lighting calculations (such as albedo, normal, specular, and roughness maps) to the WebGL context.

The `LitShader` acts as a specialized rendering pipeline component within the engine's material system. It integrates the material properties defined in [LitMaterial](/src/materials/lit-material.md) by translating them into shader uniforms, and it relies on the resource management system, specifically [Resources](/src/core/resources/resources.md), to asynchronously load and bind texture assets.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `LitShader.instanciate` | Static Method | Creates and returns a new instance of `LitShader` given a WebGL2RenderingContext and a `LitMaterial`. |
| `LitShader` | Class | Represents the shader implementation for lit materials, inheriting from `Shader`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `loadDataIntoShader` method populates shader uniforms with material properties like color, UV scale/offset, specular strength, and roughness. The `checkAndLoadTextures` method handles the complex asynchronous binding of multiple textures (mainTex, normalTex, etc.) to specific texture units, falling back to built-in textures if the material's texture is not loaded.
- **Side Effects:** The code interacts heavily with the WebGL context (`this.gl`) to bind textures and set uniforms, thereby mutating the rendering state. It also performs asynchronous loading of textures via `await` calls.
- **Error Handling:** The `bindMap` helper function checks if a texture is loaded (`activeTex.isImageLoaded`) and initiates loading if necessary, using a fallback mechanism (e.g., `BuiltinTextures.white`) if the texture is missing or not ready.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:**
    - [Resources](/src/core/resources/resources.md)
    - [BuiltinTextures](/src/core/resources/builtin-textures.md)
    - [Camera](/src/entities/camera.md)
    - [ShaderUniformsEnum](/src/enums/shader-uniforms.enum.md)
    - [JsonSerializedData](/src/interfaces.md)
    - [LitMaterial](/src/materials/lit-material.md)
    - [Texture](/src/textures/texture.md)
    - [Shader](/src/shaders/shader.md)
    - [ShaderSources](/src/shaders/shader-sources.md)