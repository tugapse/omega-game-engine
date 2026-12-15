# RenderTarget (`src/core/render/render-target.ts`)

This file defines the `RenderTarget` class, which manages an off-screen framebuffer and its associated color and depth attachments for rendering operations.

## Look here to
- How do I configure a render target to only handle depth testing (shadow maps)?
- What are the options for setting the color attachment format (`rgba8` vs `rgba16f`)?
- How should I resize an existing `RenderTarget` instance while preserving its configuration?
- Where is the logic to check for `EXT_color_buffer_float` support?
- How do I bind the target for drawing or clear its contents?

## Not here
- The specific WebGL context (`WebGL2RenderingContext`) is passed in the constructor; its creation is external.
- The specific texture creation parameters (e.g., `gl.LINEAR`, `gl.CLAMP_TO_EDGE`) are handled internally by `createTexture`.
- The actual rendering commands that use the bound target are outside this component.

## How it works
### Initialization Flow
1. The `RenderTarget` is instantiated with a `WebGL2RenderingContext`, width, height, and optional `RenderTargetOptions`.
2. The constructor determines `this.color` (defaulting to `'rgba8'`) and `this.depth` (defaulting to `'texture'`).
3. It checks if `'rgba16f'` is requested and if `RenderTarget.supportsFloatColor(gl)` returns false, throwing an error if necessary.
4. `this.resize(width, height)` is called to build the attachments.

### Attachment Creation Flow (`resize`)
1. If the size is unchanged, the method returns early. Otherwise, `this.dispose()` is called.
2. A new `WebGLFramebuffer` is created and bound.
3. If `this.color` is set, a color texture is created using `createTexture` based on the color type (`rgba8` or `rgba16f`), and attached to `COLOR_ATTACHMENT0`.
4. If `this.color` is null, `gl.drawBuffers([gl.NONE])` is called.
5. If `this.depth` is `'texture'`, a depth texture is created and attached to `DEPTH_ATTACHMENT`.
6. If `this.depth` is `'renderbuffer'`, a depth renderbuffer is created, stored, and attached to `DEPTH_ATTACHMENT`.
7. The framebuffer status is checked; if incomplete, an error is thrown.

### Rendering Flow (`bind` and `clear`)
1. `bind()` sets the current framebuffer to `this._framebuffer` and sets the viewport to `this._width` and `this._height`.
2. `clear()` checks if a color attachment exists and if a color array is provided; if so, it calls `gl.clearColor` and sets the `COLOR_BUFFER_BIT` mask.
3. If `this.depth` is set, `gl.depthMask(true)` is called, and the `DEPTH_BUFFER_BIT` is included in the mask.
4. Finally, `gl.clear(mask)` executes the clear operation.

## Changing it
### Changing the default color attachment type
1. Modify the default value for `color` within the `RenderTargetOptions` interface or the constructor logic.
2. If changing the default from `'rgba8'` to `'rgba16f'`, ensure that the calling code is aware of the potential need for `EXT_color_buffer_float` support, as the constructor will enforce this check.

### Changing depth attachment behavior
1. Modify the logic inside `resize` that handles `this.depth === 'texture'` versus `this.depth === 'renderbuffer'`.
2. If changing the depth type, ensure that any downstream code expecting the texture/renderbuffer to be available via `colorTexture`/`depthTexture` (or related getters) is updated, as the internal attachment type changes.

## Contracts & pitfalls
- `rgba16f` requires the WebGL context to support `EXT_color_buffer_float`, enforced in the constructor.
- Resizing (`resize`) completely destroys and recreates all attachments; no state is preserved between calls.
- The `bind()` method assumes the context is ready and the framebuffer is valid; failure to check `framebuffer` status before binding can lead to undefined behavior.
- `dispose()` must be called explicitly to release all WebGL resources (`_framebuffer`, textures, renderbuffers).

## Configuration
No configuration.
