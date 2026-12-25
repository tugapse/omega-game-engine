# CubeTarget (`src/reflections/cube-target.ts`)

This class manages a WebGL cubemap texture and its associated framebuffer, providing methods to draw into specific faces/levels or copy data into them.

## Look here to
- How do I set up a new cubemap target with specific HDR or level counts?
- Where do I call `bindFace` to start rendering into a specific face of the cubemap?
- How is the mipmap generation triggered for the cubemap?
- What is the correct procedure for copying a rendered frame into a cubemap face?
- How do I release the WebGL resources held by this object?

## Not here
- The specific WebGL context (`WebGL2RenderingContext`) is passed in during construction.
- The actual rendering logic (shaders, drawing calls) is external to this class.

## How it works
### Construction
1. The constructor initializes a `WebGLTexture` and a `WebGLFramebuffer` using the provided `gl` context.
2. It creates the texture, binds it as a cube map, and allocates storage using `gl.texStorage2D` based on `levels` and `hdr` flag (using `gl.RGBA16F` or `gl.RGBA8`).
3. Texture parameters are set for filtering (`LINEAR_MIPMAP_LINEAR`, `LINEAR`) and wrapping (`CLAMP_TO_EDGE`).
4. The texture is unbound.

### Binding a Face
1. `bindFace(face, level)` sets the target framebuffer to `this.framebuffer`.
2. It calculates the side size (`side`) based on the current level.
3. It attaches the specific face/level of `this.texture` to `gl.COLOR_ATTACHMENT0` for the current framebuffer.
4. It sets the viewport to match the face/level size.

### Copying a Face
1. `copyFace(face, from)` first calls `bindFace(face)` to prepare the target.
2. It binds the source framebuffer (`from.framebuffer`) to `gl.READ_FRAMEBUFFER`.
3. It executes `gl.blitFramebuffer` to copy pixel data from the source to the target cubemap face.
4. It unbinds the read framebuffer.

### Averaging Mipmaps
1. `average()` binds `this.texture` to `gl.TEXTURE0`.
2. It calls `gl.generateMipmap(gl.TEXTURE_CUBE_MAP)` to generate mipmaps across all levels.
3. It unbinds the texture.

## Changing it
### Changing HDR support
1. Modify the constructor to accept a different format if `hdr` is true, changing the call to `gl.texStorage2D`.
2. Ensure any consuming code that relies on the texture format is updated.

### Altering texture filtering
1. Change the `gl.texParameteri` calls within the constructor for `TEXTURE_MIN_FILTER` or `TEXTURE_MAG_FILTER`.
2. Verify that the change does not break rendering expectations in downstream consumers.

## Contracts & pitfalls
- The `size` parameter must be a power of two.
- The `levels` parameter dictates the initial level included in the cubemap.
- `bindFace` expects `face` to be a valid cube map face index (0-5).
- `copyFace` requires a valid source framebuffer and dimensions matching the target face size.
- The `average()` method relies on the texture being bound correctly to generate mipmaps.

## Configuration
No configuration.
