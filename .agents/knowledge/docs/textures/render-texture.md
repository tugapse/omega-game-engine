# RenderTexture (`src/textures/render-texture.ts`)

This file defines `RenderTexture`, a specialized texture class that manages two color targets, allowing a camera to render into one buffer while materials read from the other to prevent rendering feedback loops.

## Look here to
- How to get the `RenderTarget` ready for drawing into a `RenderTexture`?
- What is the correct sequence to use `beginWrite()` and `endWrite()`?
- How to check if a given URI points to a `RenderTexture`?
- Where is the `RENDER_TEXTURE_SCHEME` defined for URI construction?

## Not here
- The underlying texture implementation details: handled by the base `Texture` class.
- The specific logic for rendering: handled by the camera system using the `RenderTarget` ([core/render/render-target.md](/core/render/render-target.md)).
- The definition of `WebGLTexture`: this is a type used by the class.

## How it works
### Initializing RenderTexture
1. Instantiate `RenderTexture` with a `WebGL2RenderingContext` and a base `uri`.
2. The constructor sets `isLoaded` to true and assigns the texture name.

### Rendering Cycle Flow
1. Call `beginWrite(width, height)`: This selects the non-read target (index $1 - \text{readIndex}$), creates a new `RenderTarget` if one doesn't exist for that slot, resizes it, and returns it for drawing.
2. Perform rendering operations using the returned `RenderTarget`.
3. Call `endWrite()`: This flips the `readIndex` ($1 - \text{readIndex}$) and sets `written` to true, making the just-completed render available for reading in the next frame.
4. Accessing the texture for reading: The `glTexture` getter returns the texture associated with the current `readIndex` only if `written` is true.

### URI Construction Flow
1. Use `RenderTexture.isUri(uri)` to check if a URI starts with `RENDER_TEXTURE_SCHEME`.
2. Use `RenderTexture.uriOf(name)` to prepend `RENDER_TEXTURE_SCHEME` if the name is not already a valid URI.

## Changing it
### Modifying the Swapping Logic
1. Change the calculation in `beginWrite` to select a different target index if the current logic ($1 - \text{readIndex}$) is incorrect for the desired swap pattern.
2. Ensure `endWrite` correctly updates `readIndex` and `written` state after the render completes.

### Changing the Default Render Target Configuration
1. Modify the object passed to `new RenderTarget` inside `beginWrite` to change default properties like color format or depth buffer settings.
2. Update the `RenderTarget` constructor call in `beginWrite` to reflect the new configuration.

## Contracts & pitfalls
- The two-target swap mechanism relies strictly on calling `endWrite()` after every successful render initiated by `beginWrite()`.
- The `glTexture` getter returns `null` if `written` is false, meaning materials reading the texture before `endWrite()` will receive no texture.
- The `load()` method always resolves immediately, indicating that texture data is provided by the camera rendering process, not by loading external files.
- The `bind()` method relies on `this.glTexture` being non-null to successfully bind the texture.

## Configuration
No configuration.
