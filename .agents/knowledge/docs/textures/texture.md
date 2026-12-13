# Texture (`src/textures/texture.ts`)

This file defines the `Texture` class, which manages the lifecycle, loading, and binding of 2D textures for use within a WebGL rendering context.

## Look here to
- How to create a texture specifically for depth information (shadow mapping).
- How to load a texture from a URI using the configured resource loader.
- What parameters (filtering, wrapping) control how the texture is sampled by shaders.
- How to upload pixel data to an existing texture region (`setPixels`).
- How to read pixel data back from the GPU texture (`getPixels`).
- How to serialize or deserialize a `Texture` object for saving/loading state.

## Not here
- The definition of the default image loader: handled by the resource manager ([core/resources/resources.md](/core/resources/resources.md)).
- The implementation of the resource loader interface: defined in ([core/resources/resource-loader.md](/core/resources/resource-loader.md)).
- The main application entry point or rendering loop: handled by ([engine.md](/engine.md)).

## How it works
### Loading a Texture from URI
1. The `load()` method is called, which checks for existing promises or loaded state.
2. If not loaded, it uses `this.loader` (defaulting to `Resources.defaultLoader`) to call `loader.loadImage(uri)`.
3. Upon successful image loading, `isLoading` is set to false, `isLoaded` becomes true, and `createGLTexture(this.gl)` is called.
4. `createGLTexture` creates the `WebGLTexture`, binds it, uploads the image data via `gl.texImage2D`, applies parameters, and unbinds it.

### Creating a Solid Color or Depth Texture
1. `createDepthTexture` creates a texture, binds it, and uses `gl.texImage2D` with `gl.DEPTH_COMPONENT32F` to set depth information, configuring parameters for depth maps.
2. `create` creates a texture, binds it, and either uses `gl.texImage2D` with `null` data (for a white fallback) or uploads provided `color` data, generating mipmaps if data is present.

### Texture Parameter Update
1. Any setter (`setMinFilter`, `setMagFilter`, `setWrapS`, `setWrapT`) updates the internal property.
2. This triggers `setTextureParameters()`, which binds the texture, calls `gl.texParameteri` for all relevant modes, generates mipmaps, and unbinds.

## Changing it
### Changing Default Texture Sampling Behavior
1. Modify the default values in the `Texture` constructor or when calling `create()`: change the initial values for `minFilter`, `magFilter`, `wrapS`, or `wrapT`.
2. If the change needs to persist across sessions, update the `toJsonObject()` and `fromJson()` logic to handle the new default or required values.

### Implementing a Custom Resource Loader
1. Implement a custom class conforming to the `ResourceLoader` interface found in ([core/resources/resource-loader.md](/core/resources/resource-loader.md)).
2. Assign this custom loader to the texture instance before calling `load()`: `texture.loader = new CustomLoader();`.
3. Ensure the custom loader correctly resolves the image data expected by `texture.load()`.

## Contracts & pitfalls
- The `getPixels()` method requires the texture to be used in conjunction with a Framebuffer Object (FBO) setup, as it internally creates and cleans up a temporary FBO.
- `destroy()` calls `Resources.forgetTexture(this)`, which must be respected to prevent resource leaks in the resource manager.
- `load()` will reject if `this.gl` or `this.textureUri` is missing.
- `setPixels` requires the texture to have an initialized `_glTexture` and `gl` context.
- When deserializing via `fromJson()`, if `isImageLoaded` is true, `setTextureParameters()` is called, which assumes the underlying `_glTexture` is valid.

## Configuration
No configuration.
