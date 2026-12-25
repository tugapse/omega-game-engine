# AtmosphereTexture (`src/sky/atmosphere-texture.ts`)

This file manages the WebGLTexture resource used to store the atmosphere's layered pictures on the GPU, handling binding and data uploads.

## Look here to
- How do I bind the atmosphere textures to the correct texture unit for rendering?
- What is the required size (`PICTURES_SIZE`) for the atmosphere texture array?
- How do I ensure the texture data is updated when the `Atmosphere` object changes?
- Where is the texture resource cleaned up when it is no longer needed?

## Not here
- The definition of the atmosphere data itself: provided by `Atmosphere` ([./atmosphere.ts](/src/sky/atmosphere.md)).
- The specific dimensions of the atmosphere data: defined by `AIR_WIDTH` and `AIR_HEIGHT` ([./atmosphere.ts](/src/sky/atmosphere.md)).

## How it works
### Binding the Atmosphere Texture
1. Call `AtmosphereTexture.bind(from: Atmosphere, unit: number = ATMOSPHERE_UNIT)` to activate the texture unit.
2. The texture is bound to `gl.TEXTURE_2D_ARRAY` at the specified `unit`.
3. If `this.version` does not match `from.version`, the `send(from)` method is called to upload data.
4. The texture unit is deactivated by setting `gl.activeTexture(gl.TEXTURE0)`.

### Uploading Atmosphere Data
1. The `send(from: Atmosphere)` method first saves the current `gl.UNPACK_FLIP_Y_WEBGL` and `gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL` states.
2. It resets these pixel store parameters to `false`.
3. `gl.texSubImage3D` uploads the data from `from.texels` into the texture array at layer 0.
4. The original pixel store parameters are restored.
5. `this.version` is updated to `from.version`.

## Changing it
### Changing the Texture Unit
1. Modify the `ATMOSPHERE_UNIT` constant.
2. Update any calling code that relies on the default texture unit.

### Changing Texture Dimensions
1. Modify the `PICTURES_SIZE` constant.
2. Update the `gl.texStorage3D` call within `create()` to reflect the new size.

## Contracts & pitfalls
- The texture must be initialized with a valid `WebGL2RenderingContext` upon construction.
- The `bind` method relies on `from.version` matching to avoid unnecessary data uploads.
- The `send` method assumes `from.texels` contains data compatible with `gl.RGBA` and `gl.FLOAT` formats.
- The texture array is initialized with a depth of 3 layers.

## Configuration
No configuration.
