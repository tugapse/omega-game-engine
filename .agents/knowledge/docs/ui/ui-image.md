# UiImage (`src/ui/ui-image.ts`)

This file defines the `UiImage` class, which handles rendering an image texture onto a UI element, supporting various fitting modes, slicing, and partial filling effects.

## Look here to
- How to change the image fitting logic (stretch, contain, cover) in `UiImage.fitted`.
- Where to modify the nine-slice rendering behavior using `UiImage.nineSlices`.
- How to implement custom loading logic for the texture resource using `UiImage.load`.
- What properties control the visual appearance, such as `fit`, `slice`, or `fill`.
- How to ensure the texture resource is properly released when the `UiImage` is destroyed.

## Not here
- The definition of `Color` used for tinting: see [core/color.md](/core/color.md).
- The mechanism for acquiring and managing texture handles: see [core/resources/resource-cache.md](/core/resources/resource-cache.md).
- The base class implementation for UI elements: see [./ui-element.md](/ui/ui-element.md).
- The structure of the UI node receiving the paint call: see [./ui-node.md](/ui/ui-node.md).

## How it works
### Loading the Texture Resource
1. `UiImage.paint` calls `this.load(painter.gl)` if the texture is not yet loaded or if the URI has changed.
2. `UiImage.load` checks if the current `this.texture` URI matches `this._uri` and if `this._loading` is false.
3. If loading is required, `Resources.for(gl).textures.acquire(uri)` is called asynchronously.
4. On success, `this._handle` is updated to the new handle, `this._uri` is set, and `this._loading` is set to false. If the URI changed during loading, the new handle is released.
5. On failure, `this._loading` is set to false, and an error is logged.

### Rendering the Image
1. `UiImage.paint` first checks if `this.texture` is empty; if so, it draws a filled box using `painter.box`.
2. If a texture handle exists, it checks if the texture object (`t`) is present. If not, it returns early.
3. If `this.fit` is `'slice'`, `this.nineSlices` is called to draw the nine segmented parts.
4. Otherwise, `UiImage.fitted` is called to calculate the required box placement and UV coordinates based on `this.fit`.
5. The `draw` helper function is executed, which calls `painter.image` using the texture's GL texture and the calculated box/UVs. Note that if the texture is a `RenderTexture`, the UV coordinates are inverted vertically.

### Cleanup
1. `UiImage.destroy` releases the held resource handle (`this._handle?.release()`) and resets internal state (`this._uri = '';`).

## Changing it
### Modifying Image Fitting Behavior
1. Adjust the logic within `UiImage.fitted` to change how the target box maps to the source texture dimensions for `'contain'` or `'cover'`.
2. Ensure any changes to the geometric calculations are consistent with the input `UiBox` and texture dimensions.

### Implementing a New Fill Mode
1. Add a new case to the `switch` statement inside `UiImage.filled` for the desired `UiFill` value.
2. Define the new geometric transformation for the box and UV coordinates based on the new fill logic.
3. Update `savedFields` if the new fill mode requires saving a new state variable.

## Contracts & pitfalls
- The `UiImage` relies on `Resources.for(gl).textures.acquire(uri)` succeeding to render correctly; failure results in no texture being drawn.
- The `paint` method assumes that if `this.texture` is set, the texture resource will eventually load; if `_handle` is null during paint, it draws a fallback box.
- When using `RenderTexture`, the UV coordinates are automatically flipped vertically in the `draw` helper function; this is a hardcoded assumption about the texture source.
- The `slice` mode calculation in `nineSlices` uses `Math.max(1, ...)` to prevent division by zero if slice dimensions are zero or negative.

## Configuration
No configuration.
