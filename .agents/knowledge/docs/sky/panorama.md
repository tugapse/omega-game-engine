# Panorama (`src/sky/panorama.ts`)

This file manages the loading, processing, and binding of panoramic sky textures (like HDR images) for use in WebGL rendering.

## Look here to
- How to load a new panorama texture using a URI.
- Where the maximum allowed width for a panorama texture is defined.
- How to ensure the texture is correctly bound to the rendering pipeline.
- How to dispose of the current panorama texture resource.

## Not here
- The definition of `HdrImage` or `HdrPicture`: found in `./hdr-image`.
- The mechanism for loading binary data: handled by `Resources.for(this.gl).loadBinary(uri)` in [core/resources/resources.md](/core/resources/resources.md).

## How it works
### Loading a Panorama
1. `use(uri)` is called to initiate loading, checking if the URI has changed from `this.uri`.
2. If a URI is provided, `load(uri)` is called.
3. `load(uri)` fetches binary data using `Resources.for(this.gl).loadBinary(uri)`.
4. The data is checked: if it is an `HdrImage`, `Panorama.fit` is used; otherwise, `Panorama.decode` is used.
5. `Panorama.fit` iteratively halves the picture width until it is less than or equal to `WIDEST`.
6. `Panorama.decode` converts raw bytes into an `ImageBitmap`, potentially resizing it to `WIDEST`.
7. If the URI still matches, `show` is called with the resulting picture, and `send` converts it into a `WebGLTexture`.
8. `show` replaces the old texture with the new one, increments `version`, and updates `width`.

### Binding the Texture
1. `bind()` is called to make the texture available for drawing.
2. It sets the active texture unit to `PANORAMA_UNIT` (4).
3. It binds `this.texture` to the active unit.
4. It resets the active texture unit back to `TEXTURE0`.

## Changing it
### Adjusting Maximum Panorama Width
1. Modify the constant `WIDEST` in `src/sky/panorama.ts` to change the maximum width constraint.
2. If the change affects memory usage expectations, update documentation or related configuration files.

### Changing Texture Loading Logic
1. Modify the conditional check inside `load(uri)` to change how binary data is interpreted (e.g., changing the check `HdrImage.is(bytes)`).
2. If the decoding process changes, update `Panorama.decode` to handle the new input format.

## Contracts & pitfalls
- The `Panorama` constructor requires a valid `WebGL2RenderingContext` (`gl`).
- The `use(uri)` method will silently ignore calls if `uri` is identical to `this.uri`.
- The `load` method handles errors by logging them to the console but does not throw, meaning rendering might continue with the previous texture.
- `Panorama.fit` modifies the picture by halving its dimensions until `WIDEST` is met; this is a destructive resizing operation.
- `send` relies on `gl.getExtension('EXT_color_buffer_float')` existing for HDR texture creation; if it doesn't, it defaults to non-HDR texture creation.

## Configuration
No configuration.
