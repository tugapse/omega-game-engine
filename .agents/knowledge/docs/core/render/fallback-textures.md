# FallbackTextures (`src/core/render/fallback-textures.ts`)

This file manages the creation and caching of shared, one-texel fallback textures (white, black, normal) and a black cubemap for use when material maps are missing or loading.

## Look here to
- How to generate the shared black cubemap texture for a given WebGL2RenderingContext.
- Where to retrieve a specific one-texel fallback texture (white, black, or normal) for a context.
- How the texture caching mechanism works for different texture types within a rendering context.
- What the specific RGBA values are for the 'white', 'black', and 'normal' fallback states.

## Not here
- The definition of `WebGL2RenderingContext` or `WebGLTexture` objects.
- The logic that decides *when* a fallback texture is needed (this is external to this module).

## How it works
### Creating the Black Cubemap
1. Check the `cubes` WeakMap for an existing texture associated with the provided `gl` context.
2. If not found, create a new `WebGLTexture`, store it in `cubes`, and bind it to `gl.TEXTURE_CUBE_MAP`.
3. Loop six times (for each face), calling `gl.texImage2D` to set the texture data using the black texel color (`[0, 0, 0, 255]`).
4. Set `TEXTURE_MIN_FILTER` and `TEXTURE_MAG_FILTER` to `gl.NEAREST`.
5. Return the created/retrieved texture.

### Getting a One-Texel Fallback Texture
1. Check the `made` WeakMap for textures associated with the provided `gl` context. If none exist, initialize an empty object for that context.
2. Check the stored textures for the requested `kind` (`FallbackTexture`).
3. If the texture does not exist, create a new `WebGLTexture`, store it in `made`, and bind it to `gl.TEXTURE_2D`.
4. Call `gl.texImage2D` to set the texture data using the specific color defined in `TEXELS[kind]`.
5. Set `TEXTURE_MIN_FILTER` and `TEXTURE_MAG_FILTER` to `gl.NEAREST`.
6. Return the created/retrieved texture.

## Changing it
### Altering Fallback Color Values
1. Modify the `TEXELS` constant object to change the RGBA values for 'white', 'black', or 'normal'.
2. No other files need modification as the texture creation logic reads directly from `TEXELS`.

### Changing Texture Filtering Behavior
1. Modify the calls to `gl.texParameteri` within `FallbackTextures.cube` or `FallbackTextures.get`.
2. This change affects how the texture is sampled when used in rendering pipelines that consume these textures.

## Contracts & pitfalls
- The textures are created and bound to the active texture unit upon creation; subsequent use relies on the caller binding them correctly.
- The `cubes` and `made` WeakMaps rely on the `WebGL2RenderingContext` object reference remaining stable for correct caching.
- The texture data is hardcoded using `Uint8Array` derived from `TEXELS`, meaning changes to the underlying data type would require updating the creation logic.

## Configuration
No configuration.
