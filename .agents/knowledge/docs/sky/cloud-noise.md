# CloudNoise (`src/sky/cloud-noise.ts`)

This file manages the creation and binding of a 3D texture representing cloud noise, which is used for rendering cloud volumes.

## Look here to
- How to create or retrieve the cloud noise 3D texture for a specific WebGL2RenderingContext.
- What texture unit `CLOUD_NOISE_UNIT` corresponds to for cloud noise.
- How to ensure the 3D texture is correctly initialized with noise data.
- Where the noise generation shader source (`ShaderSources.frag.cloud_noise`) is referenced.

## Not here
- The definition of the noise generation shader itself: referenced in [shaders/shader-sources.ts](/shaders/shader-sources.md).
- The implementation details of the rendering pipeline: handled by [core/render/fullscreen-program.ts](/core/render/fullscreen-program.md).
- The context management for GL state: handled by [props/impostor/gl-state-guard.ts](/props/impostor/gl-state-guard.md).

## How it works
### Creating and Binding Cloud Noise Texture
1. `CloudNoise.bind(gl)` is called to access the texture for the given `gl` context.
2. It checks the `made` WeakMap for an existing texture; if not found, it calls `CloudNoise.create(gl)`.
3. `CloudNoise.create(gl)` creates a new `WebGLTexture`, sets up necessary GL state guards, and creates a framebuffer.
4. It allocates the 3D texture using `gl.texStorage3D` with dimensions SIZE x SIZE x SIZE.
5. It iterates from $z=0$ to $SIZE-1$, rendering a slice of the noise texture into the framebuffer using `FullscreenProgram` initialized with `ShaderSources.frag.cloud_noise`.
6. After rendering all slices, the framebuffer and program are disposed of, and the texture is stored in the `made` WeakMap.
7. `CloudNoise.bind(gl)` then activates the correct texture unit (`TEXTURE0 + CLOUD_NOISE_UNIT`) and binds the texture.

## Changing it
### Adjusting Noise Texture Size
1. Modify the constant `SIZE` at the top of the file.
2. Update the `gl.texStorage3D` call within `CloudNoise.create` to reflect the new size.
3. Update the viewport and the loop condition in `CloudNoise.create` to match the new size.

## Contracts & pitfalls
- The `made` WeakMap ensures that only one `WebGLTexture` instance is created per `WebGL2RenderingContext`.
- The texture is always bound to `CLOUD_NOISE_UNIT` when `CloudNoise.bind` is called.
- The texture creation relies on the `FullscreenProgram` correctly executing the noise generation shader for each slice.

## Configuration
No configuration.
