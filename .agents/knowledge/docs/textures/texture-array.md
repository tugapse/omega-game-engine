# TextureArray (`src/textures/texture-array.ts`)

This file implements the `TextureArray` class, which manages a WebGL2 `TEXTURE_2D_ARRAY` resource, allowing multiple layers of texture data to be stored and accessed via layer indexing in shaders.

## Look here to
- How to initialize a `TextureArray` with specific dimensions and layer counts.
- Where to write RGBA data into a specific layer of the texture array using `setLayer`.
- How to ensure mipmaps are generated across all layers after data population.
- How to bind the texture array to a specific texture unit for shader use.
- How to properly release the GPU resources using `destroy`.

## Not here
- The overall application routing logic: handled by [index.md](/index.md).
- Specific shader code that consumes the texture array: this class only provides the binding mechanism.

## How it works
### Initialization Flow
1. A `TextureArray` instance is created, taking a `WebGL2RenderingContext` (`gl`), `size` (width/height), and `layers`.
2. `gl.createTexture()` creates the underlying `WebGLTexture`.
3. `gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex)` binds the new texture.
4. `gl.texStorage3D` allocates storage for the texture, specifying `levels` based on `size`, format as `gl.RGBA8`, and dimensions (`size`, `size`, `layers`).
5. Texture parameters (`gl.REPEAT`, `gl.LINEAR_MIPMAP_LINEAR`, etc.) are set.
6. Anisotropic filtering is optionally enabled if `EXT_texture_filter_anisotropic` is available.
7. `gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)` unbinds the texture.

### Data Setting Flow
1. `setLayer` is called with a `layer` index and an RGBA data buffer.
2. `gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.glTexture)` binds the texture.
3. `gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)` sets byte alignment.
4. `gl.texSubImage3D` uploads the data to the specified `layer` index.
5. `gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)` unbinds the texture.

### Mipmap Generation Flow
1. `generateMipmaps` is called.
2. `gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.glTexture)` binds the texture.
3. `gl.generateMipmap(gl.TEXTURE_2D_ARRAY)` computes the mipmaps for all layers.
4. `gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)` unbinds the texture.

## Changing it
### Adjusting Texture Filtering
1. Modify the texture parameters set in the constructor, specifically `gl.TEXTURE_MIN_FILTER` or `gl.TEXTURE_MAG_FILTER`.
2. Ensure the `size` passed to the constructor remains a power of two if mipmapping is required.

### Changing Layer Data Upload Format
1. Modify the `gl.texSubImage3D` call within `setLayer` to change the internal format (`gl.RGBA`) or the data type (`gl.UNSIGNED_BYTE`).
2. Update the expected input type for the `rgba` parameter if the data type changes.

## Contracts & pitfalls
- The `size` parameter passed to the constructor must be a power of two if mipmapping (`gl.LINEAR_MIPMAP_LINEAR`) is used.
- The `layer` index in `setLayer` must be between 0 and `layers - 1`.
- The `setLayer` method assumes the input `rgba` buffer matches the dimensions (`size` x `size`) and format (`gl.RGBA`, `gl.UNSIGNED_BYTE`) established during construction.
- The `destroy` method must be called explicitly to release the `glTexture` resource.

## Configuration
No configuration.
