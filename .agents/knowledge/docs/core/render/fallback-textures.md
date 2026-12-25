# FallbackTextures (`core/render/fallback-textures.ts`)

This file manages and provides shared, one-texel fallback textures (white, black, normal) for use when material maps are missing or loading within a WebGL2 rendering context.

## Look here to
- How to retrieve a specific one-texel texture for a given WebGL2RenderingContext.
- Where the definitions for 'white', 'black', and 'normal' fallback textures are stored.
- How the textures are initialized and bound to the active texture unit upon first request.

## Not here
- The definition of `WebGL2RenderingContext` or `WebGLTexture`.
- The logic for material rendering or map loading.

## How it works
### Retrieving a Fallback Texture
1. Check the `made` WeakMap using the provided `gl` context to see if a texture map exists for this context.
2. If no map exists, initialize an empty map for the `gl` context in `made`.
3. Check the texture map for the requested `kind` (`FallbackTexture`).
4. If the texture does not exist for the `kind`:
    a. Create a new texture using `gl.createTexture()!`.
    b. Bind the new texture to `gl.TEXTURE_2D`.
    c. Upload the corresponding color data from `TEXELS[kind]` using `gl.texImage2D`.
    d. Set filtering parameters (`gl.NEAREST`) for min and mag filters.
    e. Store the new texture in the context's texture map.
5. Return the texture object.

## Changing it
### Modifying the default fallback colors
1. Update the `TEXELS` constant with the desired RGBA values for 'white', 'black', or 'normal'.
2. Ensure the new values are valid `[number, number, number, number]` arrays.

## Contracts & pitfalls
- The `FallbackTextures.get` method relies on the `WebGL2RenderingContext` instance being stable for the lifetime of the texture usage within that context.
- Textures are created and bound to the active texture unit upon first request; subsequent calls retrieve the existing bound texture.
- The texture creation relies on `gl.createTexture()!` succeeding; failure here would result in a runtime error.

## Configuration
No configuration.
