# Panorama (`src/sky/panorama.ts`)

This file manages the loading, scaling, and binding of sky panorama images (HDR or standard images) to a specific texture unit for rendering.

## Look here to
- How to load a new sky panorama from a URI into the `Panorama` instance.
- Where to find the maximum allowed width (`WIDEST`) for panorama textures.
- How to ensure the texture is correctly bound to `PANORAMA_UNIT` before drawing.
- How to dispose of the current panorama texture resource.

## Not here
- The definition of `HdrImage` or `HdrPicture` structures ([./hdr-image.md]).
- The implementation of asynchronous resource loading ([core/resources/resources.md]).
- The tracking mechanism for loading operations ([core/loading/loading-work.md]).

## How it works
### Loading a Panorama
1. `Panorama.use(uri)` is called, which checks if the URI has changed.
2. If the URI is new, `this.load(uri)` is called, which tracks the operation via `LoadingWork.track()`.
3. `this.load(uri)` uses `Resources.for(this.gl).loadBinary(uri)` to fetch binary data.
4. The data is checked using `HdrImage.is(bytes)`:
    - If true (HDR), `Panorama.fit(HdrImage.read(bytes))` is called to scale the HDR data down to `WIDEST`.
    - If false, `Panorama.decode(bytes)` is called to create an `ImageBitmap`, which may also be scaled if it exceeds `WIDEST`.
5. The resulting picture is passed to `this.send(picture)`, which generates a `WebGLTexture`.
6. `this.show(texture, width)` updates the internal state (`this.texture`, `this.width`, `this.version`).
7. If the URI still matches after loading, the texture is shown.

### Binding the Panorama
1. `Panorama.bind()` is called.
2. It activates `gl.TEXTURE0 + PANORAMA_UNIT` and binds `this.texture` to it.
3. It resets the active texture unit back to `gl.TEXTURE0`.

## Changing it
### Adjusting Maximum Panorama Width
1. Modify the constant `WIDEST` at the top of the file to change the maximum allowed width.
2. If the change affects memory constraints, review the logic in `Panorama.fit` and `Panorama.decode` to ensure scaling behavior remains acceptable.

### Changing Texture Format for HDR Data
1. Modify the texture creation logic within `Panorama.send()` to change the internal format used for HDR data (currently `gl.R11F_G11F_B10F`).
2. Ensure that the corresponding `gl.texImage2D` call and the check for `gl.getExtension('EXT_color_buffer_float')` are updated if the format changes.

## Contracts & pitfalls
- The `Panorama` instance must be initialized with a valid `WebGL2RenderingContext` (`gl`).
- The `use(uri)` method relies on `Resources.for(this.gl).loadBinary(uri)` successfully returning data; errors are caught and logged but do not halt the application flow.
- The `Panorama.fit` method recursively halves the width until it is less than or equal to `WIDEST`.
- The `send` method assumes that if `hdr` is true, `picture.data` contains data suitable for `gl.RGB` and `gl.FLOAT` types.
- The `bind()` method assumes that `this.texture` is not null when called, otherwise, it binds null, which may cause rendering issues.

## Configuration
No configuration.
