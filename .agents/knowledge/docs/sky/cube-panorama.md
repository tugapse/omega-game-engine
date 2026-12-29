# CubePanorama (`src/sky/cube-panorama.ts`)

This class is responsible for generating a 2D texture representation (a cubemap picture) from an existing WebGL texture cube map, suitable for use as a sky representation in rendering.

## Look here to
- How to create a new `WebGLTexture` from a `WebGLTexture` cube map input?
- What parameters control the filtering and wrapping modes for the resulting texture?
- Where is the shader program used to render the cubemap projection?
- How can I ensure the WebGL state is correctly restored after texture generation?

## Not here
- The definition of `FullscreenProgram`: see [core/render/fullscreen-program.md](/core/render/fullscreen-program.md).
- The structure of the input cube map: see [shaders/shader-sources.ts](/shaders/shader-sources.ts) for shader definitions used in rendering.
- The mechanism for managing GL state: see [props/impostor/gl-state-guard.ts](/props/impostor/gl-state-guard.ts).

## How it works
### Generating the Cubemap Picture
1. A new `WebGLTexture` is created, and a `GlStateGuard` is initialized to manage GL state.
2. The texture is configured with `SRGB8_ALPHA8` format, dimensions (`width` by `width/2`), and mipmap settings (`LINEAR_MIPMAP_LINEAR`).
3. A framebuffer (`target`) is created, and the new texture is attached as the color attachment.
4. The viewport is set to the texture dimensions.
5. The input `cube` texture is bound to `TEXTURE_CUBE_MAP`, and a `FullscreenProgram` using `ShaderSources.frag.cube_panorama` is instantiated and used.
6. Uniforms `u_cube` (set to 0) and `u_size` (set to width/height) are passed to the program.
7. The program is drawn, disposed, and the cube map binding is cleared.
8. Mipmaps are generated for the new 2D texture.
9. The framebuffer is deleted, the GL state is restored via `guard.restore()`, and the resulting `texture` is returned.

## Changing it
### Adjusting Texture Filtering/Wrapping
1. Modify the `gl.texParameteri` calls within `CubePanorama.make` to change `TEXTURE_MIN_FILTER`, `TEXTURE_MAG_FILTER`, `TEXTURE_WRAP_S`, or `TEXTURE_WRAP_T`.
2. Ensure the new parameters are compatible with the rendering pipeline that consumes the output texture.

### Changing the Rendering Shader
1. Update the shader source used in `new FullscreenProgram(gl, ShaderSources.frag.cube_panorama)` to point to a different fragment shader within [shaders/shader-sources.ts](/shaders/shader-sources.ts).
2. Verify that the new shader correctly handles the `u_cube` and `u_size` uniforms passed by `CubePanorama.make`.

## Contracts & pitfalls
- The input `cube` must be a valid `WebGLTexture` representing a cubemap.
- The input `width` determines the texture dimensions; the height is fixed at `width / 2`.
- The process relies on `gl.generateMipmap(gl.TEXTURE_2D)` succeeding after rendering to the texture.
- The `GlStateGuard` must be used correctly to prevent state corruption outside this function.

## Configuration
No configuration.
