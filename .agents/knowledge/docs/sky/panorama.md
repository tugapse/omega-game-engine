# Panorama (`src/sky/panorama.ts`)

This file manages the loading, processing, and binding of sky panorama textures, supporting both cubemap and HDR image formats for rendering.

## Look here to
- How to load a new sky panorama using a specific URI?
- Where is the maximum width limit (`WIDEST`) for panorama textures enforced?
- How to handle the transition between different sky textures while one is loading?
- What is the process for converting a raw HDR image into a usable WebGLTexture?
- How to bind the panorama texture to the correct texture unit for rendering?

## Not here
- The definition of a cubemap file structure: ([textures/cubemap-file.md](/textures/cubemap-file.md)).
- The logic for determining the version of a cubemap file from a URI: ([textures/cubemap-versions.ts](/textures/cubemap-versions.ts)).
- The mechanism for acquiring and releasing cubemap handles: ([core/resources/resources.ts](/core/resources/resources.md)).
- The core loading tracking mechanism: ([core/loading/loading-work.ts](/core/loading/loading-work.md)).

## How it works
### Loading a Panorama
1. `use(uri)` is called, which checks if the current URI and file version match the requested ones.
2. If different, `this.uri` and `this.file` are updated.
3. If `uri` is present, `LoadingWork.track(this.load(uri))` initiates loading.
4. `load(uri)` fetches binary data using `Resources.for(this.gl).loadBinary(uri)`.
5. If the bytes match `CubemapFile.is(bytes)`, `showCubemap(uri)` is called.
6. If not a cubemap file, it checks if `HdrImage.is(bytes)`:
    a. If true, `Panorama.fit(HdrImage.read(bytes))` is called to resize the HDR picture.
    b. If false, `Panorama.decode(bytes)` is called to create an `ImageBitmap`.
7. The resulting picture is shown via `this.show(this.send(picture), picture.width)` only if `this.uri` still matches the requested `uri`.

### Showing a Cubemap
1. `showCubemap(uri)` acquires a cubemap handle via `Resources.for(this.gl).cubemaps.acquire(uri)`.
2. It verifies that the current state matches the requested `uri` and `file`.
3. The width is calculated as `Math.min(Math.max(cube.size * 4, 4), WIDEST)`.
4. `this.show(CubePanorama.make(this.gl, cube.glTexture, width), width)` updates the texture.
5. The handle is released in a `finally` block.

### Rendering Texture Generation
1. `send(picture)` creates a new `WebGLTexture`.
2. It checks if the picture is HDR (`hdr = 'data' in picture`) and if the GL extension `EXT_color_buffer_float` is available to determine if mipmaps should be generated.
3. It sets pixel store parameters (`UNPACK_FLIP_Y_WEBGL`, `UNPACK_PREMULTIPLY_ALPHA_WEBGL`) to `false`.
4. It calls `gl.texImage2D` using either `gl.R11F_G11F_B10F` (for HDR) or `gl.SRGB8_ALPHA8` (for standard image).
5. It restores the pixel store parameters.
6. If mipmaps are generated, `gl.generateMipmap(gl.TEXTURE_2D)` is called, and `TEXTURE_MIN_FILTER` is set to `LINEAR_MIPMAP_LINEAR`.
7. Texture parameters (wrap/filter) are set, and the texture is unbound.

## Changing it
### Changing the Maximum Panorama Width
1. Modify the constant `WIDEST` in `src/sky/panorama.ts`.
2. If changing the limit affects how HDR images are downscaled, review `Panorama.fit` in `src/sky/panorama.ts`.
3. If changing the limit affects cubemap sizing, review the width calculation in `showCubemap` in `src/sky/panorama.ts`.

### Altering Texture Format for HDR Data
1. Modify the `gl.texImage2D` call inside `send(picture)` in `src/sky/panorama.ts`.
2. Change the internal format from `gl.R11F_G11F_B10F` to a different format if the data structure changes.
3. Ensure the corresponding `levels` logic correctly checks for the necessary GL extension if the format change impacts mipmap generation requirements.

## Contracts & pitfalls
- The `Panorama` instance must be initialized with a valid `WebGL2RenderingContext` (`gl`).
- The `use(uri)` method relies on `CubemapVersions.of(uri)` to correctly identify the file version; mismatches can lead to incorrect texture loading.
- The `load` method assumes that if `CubemapFile.is(bytes)` is false, the data is either an `HdrImage` or a standard image that can be decoded via `createImageBitmap`.
- The `send` method assumes that if `hdr` is true, the input `picture.data` is structured for `gl.R11F_G11F_B10F`.
- The `dispose()` method must be called to release the texture resource (`this.texture`) and clear the URI state.

## Configuration
No configuration.
