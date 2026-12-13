# RenderTexture (`src/textures/render-texture.ts`)

This file defines `RenderTexture`, a specialized `Texture` class used to hold the output of a camera's rendering, allowing materials to sample the rendered image via a specific URI scheme.

## Look here to
- How to generate the specific URI format (`rendertexture://<name>`) for a render texture.
- Where to find the `RenderTarget` object to draw into for a specific render texture.
- How to switch between the two internal color targets after a camera finishes rendering.
- What to do when disposing of a `RenderTexture` instance.

## Not here
- The definition of `RenderTarget` itself: see [core/render/render-target.md](/core/render/render-target.md).
- The base `Texture` class implementation: see [textures/texture.md](/textures/texture.md).

## How it works
### Creating a RenderTexture
1. Instantiate `RenderTexture` with a `WebGL2RenderingContext` and a base name string.
2. The constructor calls `renderTextureUri(uri)` to ensure the URI conforms to the `rendertexture://` scheme.
3. The texture is initialized with `isLoaded = true` and its `name` is set to its `textureName`.

### Reading the Rendered Output
1. To get the texture data for materials, access `glTexture`.
2. `glTexture` returns the color texture from the `targets` array at `this.readIndex` only if `this.written` is true; otherwise, it returns `null`.

### Writing to a RenderTexture
1. Call `beginWrite(width, height)` to get a `RenderTarget`.
2. This method calculates the target index (`1 - this.readIndex`) to ensure writing occurs to the buffer not currently being read.
3. If the target does not exist, a new `RenderTarget` is created and resized.
4. After rendering is complete, call `endWrite()` to flip `this.readIndex` and set `this.written = true`.

## Changing it
### Modifying the URI Scheme
1. Change the constant `RENDER_TEXTURE_SCHEME` in `src/textures/render-texture.ts`.
2. Update `isRenderTextureUri` and `renderTextureUri` accordingly to maintain correct URI parsing and generation.

### Changing Target Initialization
1. Modify the `RenderTarget` creation logic inside `beginWrite` in `src/textures/render-texture.ts`.
2. This requires ensuring the `RenderTarget` constructor accepts the desired configuration (e.g., changing `'rgba8'` or `depth: null`).

## Contracts & pitfalls
- `glTexture` returns `null` if `this.written` is false, meaning materials must not attempt to read before `endWrite()` is called.
- The internal state relies on `readIndex` and `written` being correctly managed by `beginWrite` and `endWrite` to prevent reading the texture currently being drawn into.
- `load()` always resolves immediately (`Promise.resolve()`) as the texture data is generated dynamically by the camera, not loaded from a file.
- `setTextureParameters()` is overridden to do nothing, implying fixed filtering/mipmapping settings.

## Configuration
No configuration.
