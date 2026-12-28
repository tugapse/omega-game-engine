# RenderTarget (`core/render/render-target.ts`)

This file defines the `RenderTarget` class, which manages off-screen framebuffers and their associated color and depth attachments for rendering operations in WebGL.

## Look here to
- How to configure a render target for depth-only rendering (shadow maps).
- Where to find the color texture or depth texture after a render pass.
- How to change the dimensions of an existing render target.
- What to do when using `rgba16f` color attachments (HDR).
- How to resolve multisampled rendering results.

## Not here
- The actual WebGL context or rendering commands: These are passed into the constructor.
- The definition of `WebGLFramebuffer`, `WebGLTexture`, etc.: These are standard WebGL types.

## How it works
### Initialization Flow
1. The `RenderTarget` is instantiated with a `WebGL2RenderingContext`, width, height, and optional `RenderTargetOptions`.
2. The constructor determines the `color` type (`rgba8` or `rgba16f`) and `depth` type ('texture' or 'renderbuffer').
3. It checks for `EXT_color_buffer_float` support if `rgba16f` is requested, throwing an error if unsupported.
4. `RenderTarget.samplesFor` calculates the effective samples based on GPU capability.
5. `resize(width, height)` is called to create or recreate all necessary attachments.

### Attachment Creation (`resize`)
1. If the size is the same, the method returns early.
2. Existing resources are cleaned up via `dispose()`.
3. A new `WebGLFramebuffer` is created and bound.
4. If `color` is set, a `WebGLTexture` is created for color attachment (using `rgba8` or `rgba16f`).
5. If `depth` is 'texture', a `WebGLTexture` is created for depth attachment.
6. If `depth` is 'renderbuffer', a `WebGLRenderbuffer` is created and attached.
7. If `samples` is set, `createSampled()` is called to set up multisampled attachments.
8. The final framebuffer status is checked; if incomplete, an error is thrown.

### Drawing/Reading Flow
1. To draw into the target, call `bind()` (for standard/sampled targets) or `bindColor()` (for depth-only reads).
2. To resolve multisampled results, call `resolve(color)` after drawing, which uses `blitFramebuffer` to copy results from the sampled framebuffer to the main target framebuffer.
3. To clear the target, call `clear(color)` specifying color and/or depth masks.

## Changing it
### Changing Color Format (e.g., to support HDR)
1. Update the `color` in `RenderTargetOptions` to `'rgba16f'`.
2. Ensure the calling code handles the potential error thrown in the constructor if `EXT_color_buffer_float` is missing.
3. If changing from `rgba8` to `rgba16f`, verify that the rendering pipeline downstream expects float data.

### Changing Depth Attachment Type
1. Modify the `depth` in `RenderTargetOptions` to `'renderbuffer'` or `'texture'`.
2. If switching to `'renderbuffer'`, ensure the downstream code that reads depth is prepared to use a renderbuffer handle instead of a texture.
3. If switching to `'texture'`, ensure the downstream code can read the depth texture using texture sampling.

## Contracts & pitfalls
- `rgba16f` requires `EXT_color_buffer_float` extension support; failure to check this results in a runtime error.
- Resizing triggers a full resource recreation via `dispose()`; no state is preserved between size changes.
- `bindColor()` creates a temporary `_colorOnly` framebuffer if one doesn't exist, which must be disposed of if the target is destroyed or resized.
- `resolve()` must be called after drawing to a sampled target before reading the final color from `colorTexture`.

## Configuration
No configuration.
