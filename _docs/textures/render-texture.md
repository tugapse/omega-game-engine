## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| RenderTexture | [src/textures/render-texture.ts](/src/textures/render-texture.ts) |

This component provides a specialized texture wrapper, `RenderTexture`, designed to act as a rendering target for a camera. Its primary responsibility is to manage a double-buffering system using two underlying `RenderTarget` instances. This mechanism allows a camera to continuously draw into one buffer while materials read the result from the other, preventing rendering feedback loops inherent in WebGL.

Architecturally, `RenderTexture` extends the base `Texture` class, integrating seamlessly into the rendering pipeline. It is managed by the camera system, where its URI (`rendertexture://<name>`) is used by materials to sample the rendered output. The state management (read/write indices) is crucial for ensuring temporal consistency during rendering passes.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RENDER_TEXTURE_SCHEME` | Constant | The URI scheme prefix used to identify render texture URIs (`rendertexture://`). |
| `isRenderTextureUri` | Function | Checks if a given string URI starts with the `RENDER_TEXTURE_SCHEME`. |
| `renderTextureUri` | Function | Ensures a given name is prefixed with `RENDER_TEXTURE_SCHEME` if it is not already a valid URI. |
| `RenderTexture` | Class | Represents a texture that a camera renders into, managing double buffering via two `RenderTarget`s. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `RenderTexture` maintains two internal `RenderTarget`s, indexed by `readIndex` and `1 - readIndex`. `beginWrite` selects the buffer not currently being read, initializes or resizes it, and returns the `RenderTarget` for drawing. `endWrite` flips the `readIndex` and sets `written` to true, making the newly drawn buffer available for reading via `glTexture`. The `glTexture` getter returns the color texture from the buffer pointed to by `readIndex` only if `written` is true.
- **Side Effects:** Mutates internal state (`targets`, `readIndex`, `written`). Interacts with the underlying WebGL context (`gl`) via methods like `bindTexture` and relies on `RenderTarget` instances to manage GPU resources.
- **Error Handling:** The `glTexture` getter returns `null` if the texture has not been written to (`!this.written`), providing a safe fallback for reading before the first render.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [../core/render/render-target](/src/core/render/render-target.ts), [./texture](/src/textures/texture.ts)