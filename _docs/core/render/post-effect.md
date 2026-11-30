## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| PostEffect | /core/render/post-effect.ts |

This component defines the abstract base class `PostEffect` and concrete implementations for applying visual filters in a rendering pipeline. Its primary responsibility is to encapsulate the logic for reading the rendered scene from a source texture and writing the processed result to a target buffer, typically involving a full-screen quad pass.

This class serves as a core service within the rendering architecture, allowing developers to chain visual effects sequentially. Concrete effects, like [RetroEffect](/core/render/post-effect.ts), inherit from `PostEffect` to define specific shader uniforms and rendering behaviors, integrating seamlessly with the rendering context provided by [RenderContext](/core/render/render-pass.interface.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| PostEffect | Class | Abstract base class for all post-processing effects. Requires implementation of `name`, `fragUri`, and `setUniforms`. |
| RetroEffect | Class | Concrete implementation of `PostEffect` providing a CRT look effect (barrel distortion, chromatic aberration, scanlines). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `render` method initializes the `FullscreenProgram` if necessary, binds the source color texture (`u_screenTexture`), applies effect-specific uniforms via `setUniforms`, and executes the draw call. The `dispose` method ensures the underlying GPU program resources are released.
- **Side Effects:** Mutates the state of the `FullscreenProgram` (creation/disposal) and interacts with the GPU context (`ctx.gl`) to perform rendering operations.
- **Error Handling:** Includes a guard clause in `render` (`if (!ctx.source) return;`) to prevent execution if no source texture is available.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [ShaderSources](/core/render/shader-sources.ts), [FullscreenProgram](/core/render/fullscreen-program.ts), [RenderContext](/core/render/render-pass.interface.ts)