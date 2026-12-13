# RenderTarget (`core/render/render-target.ts`)

This file defines the `RenderTarget` class, which manages an off-screen framebuffer and its associated color and depth attachments for rendering operations.

## Look here to
- How to initialize a target for shadow maps (depth-only).
- What to do when switching between `rgba8` and `rgba16f` color formats.
- How to change the dimensions of an existing render target.
- Where to find the texture handles for the rendered output.
- What to do before destroying a `RenderTarget` instance.

## Not here
- The specific WebGL context setup or initialization logic.
- The logic for binding the target for drawing (handled by `bind()`).
- The logic for reading the final rendered image data (handled by accessing `colorTexture` or `depthTexture`).

## How it works
### Initializing RenderTarget
1. The `constructor` is called with a `WebGL2RenderingContext`, width, height, and `RenderTargetOptions`.
2. It sets `this.color` and `this.depth` based on options, defaulting to `'rgba8'` and `'texture'` respectively.
3. It checks if `rgba16f` is requested and if `RenderTarget.supportsFloatColor(gl)` is true; otherwise, it throws an error.
4. It calls `this.resize(width, height)` to create the necessary attachments.

### Resizing RenderTarget
1. `resize(width, height)` first calls `this.dispose()` to clean up old resources.
2. It updates `this._width` and `this._height`.
3. It creates a new `WebGLFramebuffer` and binds it.
4. If `this.color` is set, it creates a color texture (`_colorTexture`) based on the color type (`RGBA16F` or `RGBA8`) and attaches it to `COLOR_ATTACHMENT0`.
5. If `this.depth` is `'texture'`, it creates and attaches a depth texture (`_depthTexture`).
6. If `this.depth` is `'renderbuffer'`, it creates and attaches a depth renderbuffer (`_depthRenderbuffer`).
7. It checks `gl.checkFramebufferStatus` and throws if the framebuffer is incomplete.

### Binding and Clearing
1. `bind()` sets the framebuffer and viewport to the target's dimensions.
2. `clear(color)` sets the clear color if `this.color` exists, and sets the depth mask if `this.depth` exists, then calls `gl.clear()` with the appropriate mask.

## Changing it
### Changing the color format from rgba8 to rgba16f
1. Update the `color` property in `RenderTargetOptions` passed to the constructor to `'rgba16f'`.
2. Ensure the underlying WebGL context supports float buffers by checking `RenderTarget.supportsFloatColor(gl)` during construction.
3. If the target already exists, call `resize()` with the new desired dimensions to trigger attachment recreation.

### Changing depth attachment from texture to renderbuffer
1. Update the `depth` property in `RenderTargetOptions` passed to the constructor to `'renderbuffer'`.
2. If the target already exists, call `resize()` to replace the depth texture with a depth renderbuffer.

## Contracts & pitfalls
- `rgba16f` requires the WebGL context to have `EXT_color_buffer_float` extension, enforced in the constructor.
- Resizing (`resize()`) completely destroys and recreates all attachments; no state is preserved across size changes.
- The `bind()` method assumes the caller has already configured the necessary shaders and pipeline state.
- The `dispose()` method must be called manually to release all associated WebGL resources.

## Configuration
No configuration.
