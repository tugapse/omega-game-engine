# CubemapTexture (`src/textures/cubemap-texture.ts`)

This file manages the lifecycle of a cubemap texture, handling the loading of six individual face images or generating a procedural white fallback for use in WebGL.

## Look here to
- How do I create a default, white cubemap texture instance?
- What is the required order for the six texture URIs when initializing a cubemap?
- How does the `load()` method handle image fetching and subsequent WebGL texture creation?
- Where do I set the texture URIs for an existing `CubemapTexture` instance?
- What happens when loading fails for one of the six face images?

## Not here
- The base texture functionality: handled by the parent class, `Texture` ([./texture.md]).
- URI resolution logic: handled by `Resources.resolveUri` ([core/resources/resources.md]).
- Serialization/Deserialization structure: handled by `JsonSerializedData` ([../interfaces.md]).

## How it works
### Loading a Cubemap from URIs
1. `load()` is called. If `isWhiteCubemap` is true, it immediately calls `generateWhiteCubemap(this.gl)` and resolves.
2. If not a white cubemap, it checks for exactly six `textureUris`.
3. It iterates through the six URIs, creating a new `Image` for each face.
4. For each URI, it calls `Resources.resolveUri()` to get the final URL, which is then assigned to the `Image.src`.
5. The `Image.onload` handler calls `setLoadedImage(i, true)`.
6. `setLoadedImage` checks `allImagesFetchedAndLoaded()`. If true, it calls `createGLTexture(this.gl)` and resolves the promise.
7. If an image errors, `Image.onerror` calls `setLoadedImage(i, false)` and rejects the promise.

### Generating a White Fallback Cubemap
1. `createWhiteCubemap(gl)` is called, creating a new instance and setting `isWhiteCubemap = true`.
2. `generateWhiteCubemap(gl)` is called, which creates a WebGL texture (`_glTexture`).
3. It iterates over the six cube map targets, using `gl.texImage2D` to load a 1x1 white pixel (`Uint8Array([255, 255, 255, 255])`) into each face.
4. Texture parameters (`minFilter`, `magFilter`, `wrapS`, `wrapT`, `wrapR`) are set using `gl.NEAREST` and `gl.CLAMP_TO_EDGE`.
5. The texture is bound and unbound.

### Creating the WebGL Texture from Loaded Images
1. `createGLTexture(gl)` is called when all images are loaded.
2. It creates the WebGL texture (`_glTexture`) and binds it.
3. It sets the texture parameters (filters and wrapping) based on instance properties.
4. It maps the six loaded images (`this.imagesData[0]` through `this.imagesData[5]`) to their corresponding cube map targets using `gl.texImage2D`.
5. `gl.generateMipmap(gl.TEXTURE_CUBE_MAP)` is called, and the texture is unbound.

## Changing it
### Changing the Fallback Cubemap Generation
1. Modify `generateWhiteCubemap` to use different pixel data or dimensions if a non-white fallback is desired.
2. Ensure the `_glTexture` creation and parameter setting logic remains consistent with the standard texture creation flow.

### Modifying Image Loading Dependencies
1. If the URI resolution needs to use a different mechanism than `Resources.resolveUri`, modify the promise chain inside the loop within `load()`.
2. If the error handling needs to change (e.g., retry logic), modify the `_image.onerror` callback in `load()`.

## Contracts & pitfalls
- The `textureUris` array must contain exactly six strings for successful loading via `load()`.
- The order of URIs must correspond to: right, left, top, bottom, front, back.
- When deserializing (`fromJson`), `isLoaded` and `isLoading` must be reset to `false` to force re-fetching of assets.
- The `bind()` method relies on `this.gl` being present; if `gl` is null, it silently returns.
- The `allImagesFetchedAndLoaded()` relies on `this.loadedImages` having exactly 6 elements corresponding to the length of `this.textureUris`.

## Configuration
No configuration.
