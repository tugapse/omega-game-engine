## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| RenderTarget | /core/render/render-target.ts |

This component defines the `RenderTarget` class, which manages an off-screen framebuffer capable of rendering graphics to textures or renderbuffers. It abstracts the complex WebGL setup required to create and manage color and depth attachments, allowing rendering operations to occur without affecting the primary screen output.

The `RenderTarget` serves as a core rendering utility within the engine's graphics pipeline. It is responsible for providing isolated rendering surfaces that can be used for post-processing effects, shadow mapping, or intermediate scene passes, fitting into the service layer responsible for graphics state management.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RenderTargetColor` | Type | Defines the supported color formats for the render target: `'rgba8'` or `'rgba16f'`. |
| `RenderTargetOptions` | Interface | Configuration object specifying the color and depth attachment types for a `RenderTarget`. |
| `RenderTarget` | Class | Manages the WebGL framebuffer and its associated attachments. Provides methods to bind, clear, and resize the target. |
| `RenderTarget.supportsFloatColor` | Static Method | Checks if the underlying WebGL context supports float color buffers via `EXT_color_buffer_float`. |
| `width` | Getter | Returns the current width of the render target. |
| `height` | Getter | Returns the current height of the render target. |
| `framebuffer` | Getter | Returns the underlying `WebGLFramebuffer` object. |
| `colorTexture` | Getter | Returns the color attachment `WebGLTexture`, if configured. |
| `depthTexture` | Getter | Returns the depth attachment `WebGLTexture`, if configured. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor initializes the target based on provided options, throwing an error if `rgba16f` is requested without the necessary WebGL extension. The `resize` method handles the creation or recreation of all attachments (`WebGLFramebuffer`, `WebGLTexture`, `WebGLRenderbuffer`) based on the new dimensions and configuration. The `createTexture` private method handles the boilerplate WebGL calls for texture creation and parameter setting.
- **Side Effects:** The code directly interacts with the WebGL context (`this.gl`) to create, bind, delete, and configure GPU resources (framebuffers, textures, renderbuffers).
- **Error Handling:** Throws an `Error` if the required `EXT_color_buffer_float` extension is missing when `rgba16f` is selected. It also throws an `Error` if `gl.checkFramebufferStatus` indicates the framebuffer is incomplete after resizing.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** WebGL2RenderingContext, WebGLFramebuffer, WebGLTexture, WebGLRenderbuffer (Implicitly used via `WebGL2RenderingContext`).
- **Internal:** None.