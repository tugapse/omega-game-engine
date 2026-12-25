# UiCanvas (`src/ui/ui-canvas.ts`)

This file defines `UiCanvas`, a `RendererBehaviour` responsible for managing and drawing user interface elements either on the screen or within a specific plane in the 3D world.

## Look here to
- How to determine if a `UiCanvas` instance exists for a given `SceneEntity` hierarchy.
- What parameters control whether the canvas draws relative to the screen or in world coordinates.
- How to adjust the scaling logic when fitting the canvas to a specific `UiViewport`.
- Where to find the logic for calculating the world bounds of a canvas when `mode` is 'world'.
- How to hook into the rendering pipeline for screen-based UI drawing.

## Not here
- The definition of UI elements themselves: handled by `UiElement` and its related components.
- The specific logic for UI interaction handling: managed by `UiInteraction`.
- The structure of the serialized data: defined in `JsonSerializedData`.
- The core rendering primitives: handled by `QuadRenderer`.

## How it works
### Screen Drawing Flow
1. The `drawScreen(view: UiViewport, width: number, height: number)` method is called.
2. `this.fit(view)` is called to adjust internal scaling (`this._scale`) and origin (`this._origin`) based on the `view`.
3. `this.paint()` is called to render the UI elements based on the calculated screen parameters.
4. A specific `AffineMatrix` transformation is constructed using `this._scale` and `this._origin` to map UI units to screen pixels.
5. `this.quads.draw()` renders the batched UI elements using the calculated matrix.

### World Drawing Flow
1. The `draw()` method is called, which only executes if `this.mode === 'world'` and `Camera.mainCamera` exists.
2. `this.place()` is called to set the canvas dimensions based on `this.worldSize`.
3. `this._scale` is set to 0.
4. `this.paint()` is called to render the UI elements.
5. The world matrix is calculated using `this.worldMatrix(model)`, incorporating the parent entity's transform.
6. `this.quads.draw()` renders the UI elements using the combined projection, view, and world matrices.

### Initialization and Update Flow
1. `initialize()` registers this canvas with `UiInteraction`.
2. `update(elapsed: number)` updates `this.tweens` and calls `UiInteraction.update(this, elapsed)`.
3. `destroy()` removes the canvas from `UiInteraction` and disposes of `this._quads`.

## Changing it
### Modifying Screen Scaling Behavior
1. Update the logic within `UiCanvas.scaleFor` if the relationship between `width`, `height`, `reference`, and `match` needs adjustment.
2. Ensure any dependent components relying on `onScreen` correctly interpret the resulting `AffineMatrix`.

### Changing World Size Calculation
1. Modify `worldMatrix(out: mat4)` to alter how `this.worldSize` is translated or scaled relative to the parent's transform.
2. If the world size calculation needs to interact with other entities, update the call to `this.parent.transform.modelMatrix`.

## Contracts & pitfalls
- `mode` dictates rendering context: if `mode` is 'screen', `isEmpty` is true, and `draw()` is skipped.
- `UiCanvas.of(entity)` relies on traversing the entity's transform chain (`t.parent`) to find an existing canvas instance.
- `fit()` relies on `SafeArea.insets` being correctly populated if `safeArea` is true and `mode` is 'screen'.
- The `pointAt` method requires `Camera.mainCamera` and the canvas's underlying HTML element dimensions to be valid for raycasting.
- `worldBounds()` assumes `this.parent` exists and has a valid `transform` when `mode` is 'world'.

## Configuration
No configuration.
