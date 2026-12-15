# Texture (`src/textures/texture.ts`)

This file defines the `Texture` class, which manages the lifecycle, loading, and GPU interaction (via WebGL) of 2D textures, including specialized methods for depth textures and solid color textures.

## Look here to
- How to create a texture specifically for shadow mapping or depth information?
- How to load an image from a URI into a usable WebGL texture?
- Where are the default values for texture filtering and wrapping modes set?
- How do I programmatically update a texture's pixel data after initial loading?
- What is the correct procedure for releasing GPU memory associated with a texture?

## Not here
- The definition of the default image loader: found in [core/resources/resource-loader.md](/core/resources/resource-loader.md).
- The central resource management system: found in [core/resources/resources.md](/core/resources/resources.md).
- The main application entry point or engine initialization: found in [engine.md](/engine.md).

## How it works
### Loading a Texture from URI
1. Check if `this._loadPromise` exists; if so, return it immediately.
2. Check if `this.isLoaded` is true; if so, resolve immediately.
3. If `this.gl` or `this.textureUri` is missing, reject the promise.
4. Use `this.loader` (defaulting to `Resources.defaultLoader`) to call `loader.loadImage(uri)`.
5. On success, set `isLoading` to false, store the `image`, set `isLoaded` to true, record dimensions, and call `createGLTexture(this.gl)`.
6. On failure, set `isLoading` to false, clear `_loadPromise`, and throw an error.

### Creating a Solid Color Texture
1. Call `Texture.create(gl, width, height, color)`.
2. If `color` is null, `gl.texImage2D` is called with `null` data, and `MIN_FILTER`/`MAG_FILTER` are set to `NEAREST`.
3. If `color` is provided, `gl.texImage2D` is called with the `color` data, and mipmaps are generated (`gl.generateMipmap`).
4. Texture parameters are set, and the texture is bound/unbound.

### Creating a Depth Texture
1. Call `Texture.createDepthTexture(gl, width, height)`.
2. `gl.createTexture()` is called, and the texture is bound.
3. `gl.texImage2D` is called using `gl.DEPTH_COMPONENT32F` as the internal format with `null` data.
4. Specific depth parameters (`NEAREST`, `CLAMP_TO_EDGE`) are set.
5. The texture is unbound, and a new `Texture` instance is returned with the GPU handle set.

### Setting Texture Parameters
1. Call `setTextureParameters()`.
2. The texture is bound.
3. `gl.texParameteri` is called four times to apply `minFilter`, `magFilter`, `wrapS`, and `wrapT` using the instance properties.
4. `gl.generateMipmap` is called.
5. The texture is unbound.

## Changing it
### Changing Default Texture Loading Behavior
1. Modify the logic within `load()` to change the default loader used when `this.loader` is undefined, likely by altering `Resources.defaultLoader` in [core/resources/resources.ts](/core/resources/resources.md).
2. If the default loader needs to be swapped, update any configuration that dictates which loader is used globally.

### Altering Depth Texture Generation
1. Modify `Texture.createDepthTexture` to use a different internal format (e.g., `gl.DEPTH_COMPONENT16F`) or different default filtering/wrapping modes.
2. Ensure any consuming code that relies on the default depth map properties is updated.

### Changing Texture Parameter Defaults
1. Modify the default values in the `Texture` class properties (`minFilter`, `magFilter`, `wrapS`, `wrapT`) in `src/textures/texture.ts`.
2. If these defaults are intended to be overridden by configuration, update the `fromJson` method to handle new configuration keys.

## Contracts & pitfalls
- The `getPixels` method requires the texture to be read back via a temporary Framebuffer Object (FBO) setup internally; external code must be aware this is a synchronous, potentially slow operation.
- The `destroy()` method calls `Resources.forgetTexture(this)`, meaning external resource tracking must rely on this call to prevent memory leaks.
- When setting parameters (`setMinFilter`, etc.), `setTextureParameters()` is called, which automatically generates mipmaps if the texture is loaded and has pixels.
- The `load()` method relies on `Resources.defaultLoader` if `this.loader` is not explicitly set.
- `createDepthTexture` assumes `gl.DEPTH_COMPONENT32F` is available and correctly configured for the target context.

## Configuration
No configuration.
