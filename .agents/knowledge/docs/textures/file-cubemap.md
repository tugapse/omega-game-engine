# FileCubemap (`src/textures/file-cubemap.ts`)

This file implements `FileCubemap`, a texture class responsible for loading and managing cubemap data from a specific `.cubemap` file URI using a provided file reader interface.

## Look here to
- How to change the maximum side size (`WIDEST`) used when calculating the cubemap dimensions.
- Where to modify the texture loading sequence when reading a `.cubemap` file.
- How to adjust the transformation applied to individual faces during texture creation (`turned` method).
- How to handle missing images for specific cubemap sides during loading.

## Not here
- The definition of `CubemapFileReader` methods: these are implemented elsewhere and provided via the constructor.
- The structure of the cubemap file itself: this relies on `CubemapFile.read` which processes the raw text content.
- The specific WebGL texture parameters: these are set within the `send` static method but rely on constants defined in `./cubemap-file`.

## How it works
### Loading a FileCubemap
1. The `load()` method is called, initializing the texture loading process.
2. `CubemapFile.read` is called on the text content retrieved via `this.files.loadText(this.fileUri)` to parse the file structure into image URIs (`images`).
3. `Promise.all` concurrently attempts to load each required image URI using `this.files.loadImage(uri)`. Errors during image loading are caught and logged, resulting in `null` for that side if loading fails.
4. After all images are loaded, `FileCubemap.sizeFor` determines the final texture size based on the largest image dimension, capped by `WIDEST`.
5. `FileCubemap.send` is called to create the WebGL texture, iterating over the loaded images and using `FileCubemap.turned` to prepare the face data (canvas elements).
6. The old texture (`this._glTexture`) is deleted, and the new texture is assigned to `this._glTexture`, setting `this._width` and `this._height`.

### Creating a Face Texture
1. The private static method `turned` creates a new HTML canvas for a single face.
2. If the corresponding `image` is null, the canvas is filled with a solid color.
3. If an image exists, `ctx.setTransform` is used to mirror or flip the image based on the `side.forward[1]` property before drawing it onto the canvas, ensuring correct orientation for the shader.

## Changing it
### Adjusting Texture Size Limit
1. Modify the constant `WIDEST` at the top of the file to change the maximum allowed dimension for any cubemap face.
2. If the size calculation needs to change, modify the logic within `FileCubemap.sizeFor`.

### Modifying Image Orientation Logic
1. Change the logic inside `FileCubemap.turned` to alter how the image is transformed (e.g., changing the transformation matrix or the drawing coordinates) when creating the canvas for a specific cubemap side.

## Contracts & pitfalls
- The `load()` method relies on `this.asked` tracking to ensure the texture is only finalized after all asynchronous loading operations have completed successfully or failed gracefully.
- The `turned` method assumes that if `side.forward[1]` is true, a specific transformation is required; changing this logic must account for the expected orientation in the shader pipeline.
- The `send` method relies on `gl.TEXTURE_CUBE_MAP_POSITIVE_X + CUBEMAP_SIDES[i]!.face` mapping correctly to the side index `i`.
- The `sizeFor` method defaults to a size of 1 if all images are null, which is the minimum expected size.

## Configuration
No configuration.
