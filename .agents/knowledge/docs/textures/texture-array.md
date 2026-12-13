# TextureArray (`src/textures/texture-array.ts`)

This class manages a WebGL2 2D texture array, allowing multiple layers of the same size to be stored in a single texture object for rendering.

## Look here to
- How to initialize a new `TextureArray` given a WebGL2 context, size, and layer count.
- Where to write data for a specific layer into the texture array using `setLayer`.
- How to ensure mipmaps are generated for the texture array after all layers are populated.
- How to bind the texture array to a specific texture unit for use in shaders.
- How to release the underlying WebGL resources when the texture array is no longer needed.

## Not here
- The overall application routing or component lifecycle management ([index.md](/index.md)).
- Specific shader logic that consumes the bound texture array.

## How it works
### TextureArray Construction
1. A `WebGLTexture` is created using `gl.createTexture()`.
2. The texture is bound to `gl.TEXTURE_2D_ARRAY`.
3. `gl.texStorage3D` allocates storage for the texture, determining the number of mipmap levels based on `size` and setting the layer count.
4. Texture parameters (`gl.REPEAT`, `gl.LINEAR_MIPMAP_LINEAR`, `gl.LINEAR`) are set, and anisotropic filtering is optionally enabled via `EXT_texture_filter_anisotropic`.
5. The texture is unbound.

### Setting a Layer
1. The texture is bound to `gl.TEXTURE_2D_ARRAY`.
2. Pixel unpacking alignment is set to 1.
3. `gl.texSubImage3D` uploads the RGBA data from the provided `rgba` buffer into the specified layer index (layer 0 is used for the first call).
4. The texture is unbound.

### Generating Mipmaps
1. The texture is bound to `gl.TEXTURE_2D_ARRAY`.
2. `gl.generateMipmap(gl.TEXTURE_2D_ARRAY)` is called to generate mipmaps across all layers.
3. The texture is unbound.

### Binding the Texture
1. The active texture unit is set using `this.gl.activeTexture(this.gl.TEXTURE0 + unit)`.
2. The `glTexture` is bound to the active texture unit.

## Changing it
### Changing Texture Filtering Behavior
1. Modify the `gl.texParameteri` calls within the constructor to change `gl.TEXTURE_MIN_FILTER` or `gl.TEXTURE_MAG_FILTER`.
2. If anisotropic filtering needs to be disabled or changed, modify the conditional block checking for `EXT_texture_filter_anisotropic` in the constructor.

### Changing Data Format or Alignment
1. Modify the `gl.texStorage3D` call in the constructor to change the internal format (e.g., from `gl.RGBA8`).
2. Modify the `gl.pixelStorei` call in `setLayer` if the expected byte alignment changes.

## Contracts & pitfalls
- The `setLayer` method expects the `rgba` input to be either a `Uint8Array` or a `Uint8ClampedArray`; if a `Uint8ClampedArray` is provided, it is copied into a `Uint8Array` before upload.
- `generateMipmaps` must be called after the final layer has been set for the texture to display correctly with mipmaps.
- The texture array is initialized with a fixed number of layers (`layers`) and size (`size`) upon construction; these cannot be changed later.
- The `destroy` method must be called to prevent WebGL resource leaks.

## Configuration
No configuration.
