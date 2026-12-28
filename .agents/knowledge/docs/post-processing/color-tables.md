# ColorTables (`src/post-processing/color-tables.ts`)

This class manages the loading, caching, and disposal of 3D WebGL textures representing color tables, keyed by their URI.

## Look here to
- How to ensure a specific color table URI is loaded into the `ColorTables` instance.
- Where to find the logic that validates if an image is suitable for use as a color table (e.g., strip dimensions).
- How to clean up all loaded WebGL textures when the `ColorTables` instance is no longer needed.
- How the texture parameters (filtering, wrapping) are set for the 3D textures.

## Not here
- The definition of `LoadedImage`: handled by [core/resources/resource-loader.md](/core/resources/resource-loader.md).
- The mechanism for fetching resources by URI: handled by [core/resources/resources.md](/core/resources/resources.md).
- The specific structure or reading logic for color table data: handled by `ColorTableImage`.

## How it works
### Loading a Color Table
1. A request for a table URI is made via `get(uri)`.
2. If the texture is not in `this.textures`, `load(uri)` is called, setting the entry to `null`.
3. `load(uri)` calls `Resources.for(this.gl).loadImage(uri)` to asynchronously fetch the `LoadedImage`.
4. The fetched image is passed to `upload(image)`, which performs validation and texture creation.
5. `upload` validates the image dimensions using `ColorTableImage.sizeOf`.
6. `upload` creates a canvas, draws the image, and uses `ColorTableImage.read` to extract texture data.
7. A `WebGLTexture` is created, configured with 3D parameters (e.g., `gl.TEXTURE_MIN_FILTER` set to `gl.LINEAR`), and populated using `gl.texImage3D`.
8. The texture is stored in `this.textures` under the URI, or deleted if the load failed or was disposed mid-load.

### Disposing Resources
1. `dispose()` iterates over all entries in `this.textures`.
2. For every non-null texture, `this.gl.deleteTexture(texture)` is called.
3. The internal map `this.textures` is cleared.

## Changing it
### Changing Texture Parameters
1. Modify the texture parameters (e.g., changing `gl.LINEAR` to `gl.NEAREST`) within the `upload` method.
2. Ensure that the `gl.pixelStorei` calls correctly restore the original `flip` and `premultiply` states after texture binding.

### Altering Validation Rules
1. Modify the dimension check within `upload` by changing the condition in `ColorTableImage.sizeOf(width, height)`.
2. If the validation logic changes, ensure that any calling code relying on the specific error message format is updated.

## Contracts & pitfalls
- The `gl` context provided in the constructor must be a valid `WebGL2RenderingContext`.
- The `get` method guarantees that if the texture is not present, it will be asynchronously loaded, but it returns `null` immediately if the load hasn't completed.
- The `upload` method strictly requires the input image dimensions to satisfy `ColorTableImage.sizeOf`. Failure throws an error, which is caught in `load` and logged as a warning.
- The `dispose` method must be called to prevent WebGL resource leaks.

## Configuration
No configuration.
