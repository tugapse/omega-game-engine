# CloudMap (`src/sky/cloud-map.ts`)

This file manages the creation and binding of a static texture map representing atmospheric clouds, which is rendered once by the GPU.

## Look here to
- How to change the resolution (`SIZE`) of the cloud map texture.
- Where to modify the texture filtering and wrapping parameters for the cloud map.
- How to trigger the initial creation and binding of the cloud map texture.
- What texture unit (`CLOUD_MAP_UNIT`) the cloud map is bound to during rendering.

## Not here
- The rendering logic for the cloud map itself: handled by the shader program using `ShaderSources.frag.cloud_map` ([shaders/shader-sources.ts](/shaders/shader-sources.md)).
- The texture object lifecycle management: handled by the `WeakMap` instance within this file.
- The specific GLSL code used for rendering: found in `ShaderSources.frag.cloud_map` ([shaders/shader-sources.ts](/shaders/shader-sources.md)).

## How it works
### Creating the Cloud Map Texture
1. `CloudMap.bind(gl)` is called, which checks the `made` WeakMap for an existing texture for the given `gl` context.
2. If not found, `CloudMap.create(gl)` is called to generate the texture.
3. `CloudMap.create(gl)` creates a `WebGLTexture`, a `GlStateGuard`, and a temporary framebuffer.
4. The texture is configured with `SIZE` (512x512) using `gl.texStorage2D` with `LINEAR_MIPMAP_LINEAR` filtering and `REPEAT` wrapping.
5. The texture is attached to the framebuffer, and a viewport is set to `SIZE` x `SIZE`.
6. A `FullscreenProgram` is instantiated using `ShaderSources.frag.cloud_map` ([shaders/shader-sources.ts](/shaders/shader-sources.md)), used to draw the cloud map content.
7. The program is used and drawn, then disposed.
8. Mipmaps are generated using `gl.generateMipmap`.
9. The framebuffer is deleted, the guard is restored, and the texture is stored in the `made` WeakMap.
10. `CloudMap.bind(gl)` then binds the retrieved or newly created texture to `CLOUD_MAP_UNIT` (3) and activates texture unit 0.

## Changing it
### Adjusting Cloud Map Resolution
1. Modify the constant `SIZE` at the top of the file to the desired dimension.
2. Ensure any downstream code relying on the texture size (e.g., viewport setup) is updated if the change affects rendering pipelines outside this file.

## Contracts & pitfalls
- The texture creation relies on the `WebGL2RenderingContext` being valid and capable of supporting the required texture formats and functions.
- The texture is created only once per `WebGL2RenderingContext` instance due to the use of `WeakMap`.
- The texture is bound to texture unit 3 (`CLOUD_MAP_UNIT`), and the code explicitly restores texture unit 0 after binding.
- The creation process involves an internal rendering pass using a fullscreen program, which must execute successfully to produce the texture.

## Configuration
No configuration.
