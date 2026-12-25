# TextBehaviour (`src/text/text-behaviour.ts`)

This file implements the `TextBehaviour`, responsible for rendering text entities in the scene by calculating text layout, generating quad geometry, and rendering it using a specialized shader and quad batch.

## Look here to
- How to change the text alignment logic (center, right, middle, bottom).
- Where to modify the text rendering appearance (font, size, color, shadow settings).
- How to force text to always face the camera regardless of entity rotation.
- How to adjust the bounding box used for collision/culling checks for the text entity.
- Where to hook into the text rendering pipeline before drawing occurs (`beforeRender`).

## Not here
- The core logic for text layout calculation: handled by `TextBlock` ([./text-block.md]).
- The specific geometry generation for the bounding box: handled by `TextBehaviour.corners`.
- The definition of text styles and fields: defined in `./text-style.ts`.
- The camera's projection and view matrix: managed by `Camera` ([../entities/camera.md]).

## How it works
### Text Rendering Flow
1. `beforeRender()` is called, which triggers `refresh()`.
2. `refresh()` calls `this._block.layout(this, ...)` to calculate text dimensions based on `maxWidth` or available space.
3. If layout succeeds, `refresh()` serializes the current text properties into a `look` string.
4. If `look` differs from `this._painted`, the text is updated:
    a. The width and vertical position (`x`, `y`) are calculated based on `align` and `verticalAlign`.
    b. `this._batch.clear()` is called.
    c. `this._block.paint(this._batch, this, layout, ...)` generates the quad geometry into the batch.
    d. `this._painted` is updated, and the entity's mesh bounding box (`this._box`) is set based on the layout.
5. `draw()` is called:
    a. `refresh()` is called again to ensure up-to-date data.
    b. If `_batch.count` is non-zero and `Camera.mainCamera` exists, `QuadRenderer` is initialized/used.
    c. The model matrix is calculated: if `faceCamera` is true, `placed(camera)` is used to orient the text to the camera view; otherwise, the entity's model matrix is used.
    d. The final rendering matrix is constructed by combining the camera's projection/view matrix with the calculated model matrix.
    e. `this._quads.draw()` renders the geometry from `this._batch` using the calculated matrices.

### Bounding Box Calculation Flow
1. `worldBounds(out: Sphere)` is called.
2. `refresh()` is called to ensure `this._box` is current.
3. The entity's model matrix (`m`) is retrieved.
4. The scale factor is determined from the model matrix.
5. The sphere center is set using the entity's position from the model matrix.
6. The radius is calculated based on the dimensions of `this._box` scaled by the model matrix scale.

## Changing it
### Modifying Text Appearance (Color, Font, Size)
1. Change properties like `text`, `font`, `weight`, `size`, `color`, `outline`, or `shadowColor` directly on the `TextBehaviour` instance.
2. Ensure the change is reflected by observing that `refresh()` detects the change in the `look` string and updates the geometry.

### Changing Text Orientation Logic
1. To change how text is oriented when `faceCamera` is true, modify the logic inside `placed(camera: Camera)`.
2. If you need to change the matrix math used, you must also verify how `mat4.multiply` is used in `draw()` to ensure the new orientation is correctly integrated with the camera matrices.

## Contracts & pitfalls
- The text geometry (`this.mesh.meshData`) is always a placeholder rectangle used for editor selection and bounding box calculation, not the actual text shape.
- The `refresh()` method relies on `this._block.layout()` returning a valid layout object; if it returns null, rendering is skipped for that frame.
- The `_box` property is updated in `refresh()` and is used by `worldBounds()`, so any change to layout logic must correctly update `this._box`.
- The `faceCamera` logic in `placed()` assumes the camera's view matrix rows represent world axes correctly for transformation.
- The entity's mesh is updated via `this.mesh.meshData.vertices` inside `refresh()`, which must be synchronized with the calculated `this._box`.

## Configuration
No configuration.
