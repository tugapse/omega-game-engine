# UiPanel (`src/ui/ui-panel.ts`)

This file defines the `UiPanel` class, which renders a rectangular container element with optional color, gradient, border, and rounded corners.

## Look here to
- change the default background color or border color of the UiPanel
- implement a new gradient type for the UiPanel
- modify how the UiPanel interacts with pointer events (e.g., `blocksPointer`)
- adjust the default border width or corner radius of the panel

## Not here
- The definition of the base `UiElement` class ([./ui-element.md]).
- The implementation details of drawing primitives like `painter.box` ([./ui-painter.md]).
- The specific types for gradients like `QuadGradient` ([../core/quads/quad-batch.md]).

## How it works
### Rendering the Panel
1. The `paint` method is called, receiving a `UiPainter` and `UiNode`.
2. The `painter.box` method is invoked, using `node.width` and `node.height` for dimensions.
3. The panel's `color`, `radius`, `border`, and `borderColor` are passed directly to `painter.box`.
4. If `this.gradient` is not `'none'`, the `endColor` and the appropriate `QuadGradient` (Vertical or Horizontal) are passed as `color2` and `gradient` arguments to `painter.box`.

## Changing it
### Changing the default background color
1. Modify the `color` property initialization within `UiPanel`.
2. Ensure the new `Color` instance is correctly initialized with the desired RGBA values.

### Adding a new gradient type
1. Update the type definition for `gradient` in `UiPanel` to include the new type.
2. Update the conditional logic within `paint` to handle the new gradient type, potentially introducing a new `QuadGradient` variant.

## Contracts & pitfalls
- The `paint` method relies on `node.width` and `node.height` being correctly set on the `UiNode` passed to it.
- The `gradient` property must be one of `'none'`, `'vertical'`, or `'horizontal'` for the rendering logic to function as written.
- The `savedFields` array dictates which properties are persisted; adding a new property requires updating this array.

## Configuration
No configuration.
