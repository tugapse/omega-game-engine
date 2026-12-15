# RenderTexture (`src/textures/render-texture.ts`)

This file defines `RenderTexture`, a specialized texture class that manages two color targets and swaps between them during rendering to prevent feedback loops when a camera renders into itself.

## Look here to
- How to create a new `RenderTexture` instance for a specific camera target.
- How to get the `RenderTarget` ready for drawing in the current frame using `beginWrite`.
- What to call after drawing is complete to make the result available for reading in the next frame (`endWrite`).
- How to retrieve the texture data that was rendered in the last completed frame via `glTexture`.

## Not here
- The definition of `RenderTarget` itself: see [core/render/render-target.md](/core/render/render-target.md).
- The base `Texture` class implementation: see [textures/texture.md](/textures/texture.md).

## How it works
### Creating and Initializing
1. Instantiate `RenderTexture` by providing a `WebGL2RenderingContext` and a base `uri`.
2. The constructor sets `isLoaded` to true and initializes the internal `targets` array to hold two `RenderTarget` objects (initially null).

### Rendering Cycle (Writing)
1. Call `beginWrite(width, height)` to get the target for the current frame.
2. This method calculates the alternate target index (`1 - this.readIndex`) to ensure writing occurs to the buffer not currently being read.
3. If the alternate target is null, a new `RenderTarget` is created and stored in `this.targets`.
4. The target is resized to the specified `width` and `height`.
5. Call `endWrite()` after rendering is complete. This flips `readIndex` to point to the newly written target and sets `written` to true.

### Reading Cycle (Accessing)
1. Accessing `glTexture` returns the texture from the `readIndex` target only if `this.written` is true.
2. The texture is bound using `bind()`, which uses the value returned by `glTexture`.

## Changing it
### Modifying the Render Target Format
1. Locate `beginWrite` in `src/textures/render-texture.ts`.
2. Change the default configuration object passed to `new RenderTarget(...)` (e.g., change `'rgba8'` or `depth: null`).
3. Ensure any consuming code that relies on the default format is updated.

### Changing the Target Swapping Logic
1. Modify the state update in `endWrite()` in `src/textures/render-texture.ts`.
2. If a different swapping mechanism is required, update how `readIndex` and `written` are manipulated.

## Contracts & pitfalls
- The texture relies on the `RenderTarget` being correctly initialized and resized before `endWrite()` is called.
- The `glTexture` getter returns null if `written` is false, meaning reading the texture before the first render will yield nothing.
- The internal state relies on `readIndex` and `written` being correctly managed across frames; failure to call `endWrite()` after rendering will result in stale or null texture reads.
- The `textureName` property extracts the name by slicing off `RENDER_TEXTURE_SCHEME`; ensure this scheme is consistent if renaming the prefix.

## Configuration
No configuration.
