# CanvasViewport (`core/canvas-viewport.ts`)

This file provides a static class to centrally store and access the current width and height dimensions of the rendering canvas or viewport across the engine.

## Look here to
- Where do I set the current width and height of the rendering surface?
- How can I retrieve the current dimensions for rendering operations?
- What is the source of truth for the canvas size used by other engine components?

## Not here
- Logic for actually resizing the canvas: This is handled elsewhere in the engine.
- Detailed rendering pipeline steps: The viewport only provides dimensions, not rendering logic.

## How it works
### Accessing Viewport Dimensions
1. Access `CanvasViewport.rendererWidth` to retrieve the current width.
2. Access `CanvasViewport.rendererHeight` to retrieve the current height.

### Updating Viewport Dimensions
1. The dimensions must be set externally by code that detects a canvas resize event, updating `CanvasViewport.rendererWidth` and `CanvasViewport.rendererHeight`.

## Changing it
### Changing the default initial dimensions
1. Modify the initial values of `CanvasViewport.rendererWidth` and `CanvasViewport.rendererHeight` in `core/canvas-viewport.ts`.
2. Ensure any component that relies on these defaults is updated if the change affects its initialization logic.

## Contracts & pitfalls
- The values `rendererWidth` and `rendererHeight` must be explicitly updated by external code whenever the physical canvas size changes; they do not update automatically.
- Components relying on these values must handle the initial state where both are 0.

## Configuration
No configuration.
