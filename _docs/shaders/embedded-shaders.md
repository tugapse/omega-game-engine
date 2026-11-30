## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| EMBEDDED_SHADERS | [src/shaders/embedded-shaders.ts](/src/shaders/embedded-shaders.ts) |

This component serves as a static registry containing pre-compiled GLSL shader source code strings. It maps specific ShaderSources URIs to their corresponding shader code blocks, allowing the engine to load and use these shaders directly without needing to read external files at runtime.

It functions as a critical asset bundle for the rendering pipeline, providing the raw shader programs necessary for various rendering passes, such as entity picking, terrain rendering, skybox generation, and post-processing effects. It integrates these shaders into the core engine logic, which relies on these embedded definitions to execute rendering commands.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| EMBEDDED_SHADERS | Object | A read-only map where keys are ShaderSources URIs (strings) and values are the corresponding GLSL source code (strings). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component is a simple exported constant object (`EMBEDDED_SHADERS`) that holds key-value pairs mapping shader URIs to their GLSL source code. The content of these strings defines the actual shader logic (e.g., lighting, fog, distortion).
- **Side Effects:** None. It is a static data structure.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** None.