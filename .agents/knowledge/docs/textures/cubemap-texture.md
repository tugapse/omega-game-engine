# CubemapTexture (`src/textures/cubemap-texture.ts`)

This file manages the lifecycle of a cubemap texture, handling the loading of six individual face images or generating a procedural white fallback for use in WebGL.

## Look here to
- How do I create a default, white cubemap texture?
- What are the required six URIs for loading a custom cubemap?
- How does the `load()` method handle image fetching and subsequent WebGL texture creation?
- Where do I set the texture URIs after instantiation?
- How is the cubemap serialized/deserialized for persistence?

## Not here
- The base `Texture` class implementation details ([textures/texture.md](/textures/texture.md)).
- The mechanism for resolving asset URIs ([core/resources/resources.md](/core/resources/resources.md)).
- The top-level application entry point ([index.md](/index.md)).

## How it works
### Loading a Custom Cubemap
1. `load()` is called. If `isWhiteCubemap` is false, it proceeds.
2. It verifies `textureUris` exists and has exactly six elements.
3. It iterates through `textureUris`, creating a new `Image` element for each face.
4. For each URI, `Resources.resolveUri()` is called to get the final URL before setting `_image.src`.
5. On `onload`, `setLoadedImage(i, true)` is called.
6. `setLoadedImage` checks `allImagesFetchedAndLoaded()`. If true, it calls `createGLTexture(this.gl)` and sets `isLoaded = true`.
7. On `onerror`, `setLoadedImage(i, false)` is called, which triggers rejection if all images have been attempted.

### Creating a White Fallback Cubemap
1. `createWhiteCubemap(gl)` is called, creating a new `CubemapTexture` instance.
2. `isWhiteCubemap` is set to true, and `generateWhiteCubemap(gl)` is called.
3. `generateWhiteCubemap` creates a WebGL texture (`_glTexture`), binds it to `TEXTURE_CUBE_MAP`, and uses `gl.texImage2D` six times to fill it with 1x1 white pixels for all six faces.
4. Filter and wrap parameters are set, and the texture is unbound.
5. `isLoaded` is set to true.

### Creating the WebGL Texture from Loaded Images
1. `createGLTexture(gl)` is called when all images are loaded.
2. It creates `_glTexture` and calls `bind()`.
3. It iterates over the six faces, using `gl.texImage2D` to upload the data from `this.imagesData[i]` to the corresponding cube map face target.
4. `gl.generateMipmap(gl.TEXTURE_CUBE_MAP)` is called, and the texture is unbound.

## Changing it
### Modifying Image Loading Logic
1. Adjust the logic within the `_image.onload` or `_image.onerror` handlers inside `load()` to change how success/failure is reported to `setLoadedImage`.
2. Ensure that if the error handling needs to be more granular, the rejection logic in `load()` is updated.

### Changing White Cubemap Generation
1. Modify `generateWhiteCubemap(gl)` to use a different color or size than 1x1.
2. If changing the color, update the `whitePixel` `Uint8Array` definition.

## Contracts & pitfalls
- The `load()` method requires exactly six `textureUris` for custom cubemaps; otherwise, it rejects.
- `createGLTexture` relies on `this.imagesData` having exactly six valid `HTMLImageElement` objects corresponding to the face order: right, left, top, bottom, front, back.
- When deserializing via `fromJson`, `isLoaded` and `isLoading` are explicitly reset to `false` to force a reload of resources.
- The `bind()` method assumes `this.gl` is available; if not, it silently returns.

## Configuration
No configuration.
