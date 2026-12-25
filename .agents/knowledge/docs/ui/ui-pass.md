# UiPass (`src/ui/ui-pass.ts`)

This class manages the final rendering pass for screen canvases, drawing UI elements over the main scene rendering output.

## Look here to
- How do I enable or disable the drawing of screen canvases in the editor view?
- Where is the list of screen canvases determined and sorted for rendering?
- How can I modify the viewport parameters used when drawing the screen canvases?
- What is the entry point for rendering the UI pass given a WebGL context and scene?

## Not here
- The definition of a `Scene` object: see [entities/scene.md](/entities/scene.md).
- The structure of `RenderStats` used for tracking draw calls: see [core/render/render-stats.md](/core/render/render-stats.md).
- The specific implementation of `UiCanvas` drawing logic: see [./ui-canvas.md](/ui/ui-canvas.md).

## How it works
### Rendering the UI Pass
1. The `render` method is called, incrementing `UiSolver.frame`.
2. It checks if `this.enabled` is true and if `UiInteraction.canvases` is non-empty; otherwise, it returns early.
3. `UiPass.screenCanvases(scene)` is called to filter and sort the relevant `UiCanvas` objects for the given `scene`.
4. If canvases exist, `this.draw` is called, passing the WebGL context, canvases, and stats.
5. The `draw` method sets the framebuffer to null and sets the viewport to the drawing buffer dimensions.
6. It iterates over the canvases, calling `canvas.drawScreen(view, width, height)` for each.
7. For each canvas, statistics are updated using `stats?.add('ui', draws, canvas.trianglesDrawn)`.
8. Finally, `gl.enable(gl.DEPTH_TEST)` is called.

### Determining Screen Canvases
1. `UiPass.screenCanvases(scene)` filters `UiInteraction.canvases` to include only canvases where `mode` is 'screen', the canvas's parent scene matches the input `scene`, the canvas is `shown`, and the canvas's parent object is included in `scene.objects`.
2. The resulting canvases are sorted based on `a.order - b.order`.

## Changing it
### Changing Canvas Filtering Logic
1. Modify the filtering logic inside `UiPass.screenCanvases` to change which canvases are included in the render list.
2. Ensure any changes to filtering criteria are consistent with how `UiInteraction.canvases` is populated elsewhere.

### Modifying Drawing Behavior
1. Adjust the `draw` method to change how the viewport or framebuffer is set before iterating through canvases.
2. If statistics tracking needs modification, update the call to `stats?.add` within the loop in `draw`.

## Contracts & pitfalls
- The `view` property defaults to using the drawing buffer size if `this.view` is null, calculating density based on `gl.canvas.clientWidth`.
- The drawing process assumes `gl.drawingBufferWidth` and `gl.drawingBufferHeight` are the correct dimensions for the final output.
- The `draw` method explicitly enables `gl.DEPTH_TEST` after drawing all canvases.
- The filtering in `screenCanvases` relies on `c.parent?.scene === scene` and `scene.objects.includes(c.parent)`.

## Configuration
No configuration.
