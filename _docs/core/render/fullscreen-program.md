## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| FullscreenProgram | /core/render/fullscreen-program.ts |

This component is responsible for creating and managing a WebGL program specifically designed to render a full-screen triangle. This program is essential for post-processing effects, such as tone mapping or texture copying, where the rendering pipeline needs to process every pixel of an input texture. It synchronously builds the shader program using pre-embedded vertex and fragment shader sources.

It acts as a core rendering utility within the graphics subsystem. It encapsulates the necessary WebGL state management—including the program object and the Vertex Array Object (VAO)—to allow other rendering passes to easily utilize it for fullscreen drawing operations.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `FullscreenProgram` | Class | Manages the WebGL program and VAO for fullscreen rendering. |
| `FullscreenProgram.use()` | Method | Activates this program for subsequent drawing calls on the context. |
| `FullscreenProgram.uniform(name)` | Method | Retrieves a `WebGLUniformLocation` for a named uniform, caching the result. |
| `FullscreenProgram.bindTexture(name, texture, unit)` | Method | Binds a specific `WebGLTexture` to a texture unit and sets the corresponding sampler uniform in the shader. |
| `FullscreenProgram.draw()` | Method | Executes the rendering by drawing a full-screen triangle using the bound VAO. |
| `FullscreenProgram.dispose()` | Method | Releases the associated `WebGLProgram` and `WebGLVertexArrayObject` from the GPU context. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor links the vertex and fragment shaders provided by embedded resources. It initializes a VAO, which is required by WebGL2 even for simple geometry. The `draw` method utilizes the VAO to render three vertices, which implicitly cover the entire screen when used in a fullscreen pass.
- **Side Effects:** Interacts heavily with the `WebGL2RenderingContext` (`gl`), causing state changes on the GPU (e.g., `gl.useProgram`, `gl.bindVertexArray`, `gl.activeTexture`).
- **Error Handling:** Throws an `Error` if the required vertex or fragment shader sources are missing from the embedded shader map. The static `link` method also throws errors if shader compilation or program linking fails, providing the relevant log information.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [../../shaders/embedded-shaders](/core/render/fullscreen-program.ts) (via `EMBEDDED_SHADERS`), [../../shaders/shader-sources](/core/render/fullscreen-program.ts) (via `ShaderSources`).