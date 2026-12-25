# Texture (`src/textures/texture.ts`)

This file defines the `Texture` class, which manages the lifecycle, loading, and interaction of 2D textures with a WebGL rendering context, including specialized methods for depth and solid color textures.

## Look here to
- How to create a texture specifically for shadow mapping or depth information using `createDepthTexture`.
- How to create a solid color texture or a texture from raw pixel data using `create`.
- How to asynchronously load an image from a URI into a `Texture` instance using `load()`.
- Where to find the default texture filtering and wrapping modes used by the class.
- How to update texture parameters (like filtering or wrapping) after initialization.
- How to extract pixel data from a texture using `getPixels()`.

## Not here
- The implementation details of the default image loading mechanism: handled by the resource loader ([core/resources/resource-loader.md](/core/resources/resource-loader.md)).
- The global resource management system that tracks and forgets textures: handled by the resources module ([core/resources/resources.md](/core/resources/resources.md)).
- The main application entry point or rendering loop: referenced via the WebGL context dependency.

## How it works
### Loading a Texture from URI
1. Check if `_loadPromise` exists; if so, return it.
2. Check if `isLoaded` is true; if so, return resolved promise.
3. Check for `gl` context or `textureUri`; reject if missing.
4. Determine the `loader` (using `Resources.defaultLoader` if `this.loader` is unset).
5. Set `isLoading = true` and initiate `loader.loadImage(uri)`.
6. On success: set `isLoading = false`, set `isLoaded = true`, store image dimensions, and call `createGLTexture(this.gl)`.
7. On failure: set `isLoading = false`, reset `_loadPromise`, and throw an error.

### Creating a Depth Texture
1. Call `gl.createTexture()` to get a raw WebGL texture handle.
2. Bind the texture to `TEXTURE_2D`.
3. Call `gl.texImage2D` specifying `gl.DEPTH_COMPONENT32F` as the internal format and `null` for initial data.
4. Set filtering and wrapping parameters to `NEAREST` and `CLAMP_TO_EDGE`.
5. Unbind the texture.
6. Instantiate and return a new `Texture` object, setting its internal texture handle and marking it as loaded.

### Creating a Color Texture
1. Call `gl.createTexture()` to get a raw WebGL texture handle.
2. Bind the texture to `TEXTURE_2D`.
3. If `color` is null, call `gl.texImage2D` with `null` data (creating a white/empty texture). Otherwise, call `gl.texImage2D` supplying the `color` data.
4. Set appropriate filtering and wrapping parameters based on whether color data was provided (mipmapping is generated if data is present).
5. Unbind the texture.
6. Instantiate and return a new `Texture` object, setting its internal texture handle and marking it as loaded.

### Rebuilding Texture Data
1. Check for valid `gl`, `isLoaded`, and `image`.
2. Bind the texture.
3. Call `gl.texImage2D` using the current `this.image` data.
4. Call `setTextureParameters()`.
5. Unbind the texture.

## Changing it
### Customizing Default Texture Parameters
1. Modify the default values in the `Texture` constructor or when calling `create()` to change the initial `minFilter`, `magFilter`, `wrapS`, or `wrapT`.
2. If the change affects how textures are loaded, ensure the `load()` method correctly propagates the new default settings if `this.loader` is not set.

### Implementing a Custom Texture Loader
1. Implement a new class conforming to `ResourceLoader` (or extend `Resources.defaultLoader`).
2. In `Texture.load()`, modify the line `const loader = this.loader ?? Resources.defaultLoader;` to use the new loader instance.
3. Ensure the new loader correctly resolves to an `HTMLImageElement` compatible with `createGLTexture`.

## Contracts & pitfalls
- The `getPixels()` method requires the texture to be read back via a temporary Framebuffer Object (FBO) setup internally; this implementation is noted as incomplete regarding FBO management.
- Texture parameters (`minFilter`, `magFilter`, etc.) are only applied to the GPU when `setTextureParameters()` is called, which happens automatically after setters or during `create`/`load`.
- `destroy()` calls `Resources.forgetTexture(this)`, meaning this object must be explicitly destroyed to prevent resource leaks in the resource cache.
- `load()` will return the same promise if called multiple times while the texture is loading, preventing redundant network requests.
- `createDepthTexture` hardcodes specific WebGL constants (`gl.DEPTH_COMPONENT32F`, etc.) which must be respected if depth map behavior is required.

## Configuration
No configuration.
