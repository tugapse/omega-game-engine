# UiPainter (`src/ui/ui-painter.ts`)

This file is responsible for collecting and preparing drawing commands (boxes, images, text) into a batch for rendering using a WebGL2 context.

## Look here to
- How do I adjust the screen pixel scaling factor for drawing elements?
- Where do I set the overall drawing shade or tint for all elements?
- How can I restrict drawing to a specific area using a margin or clip?
- What is the sequence to start and end a drawing pass?
- How do I apply a rotation to a drawn box element?

## Not here
- The definition of a drawing element: provided by `UiNode` ([./ui-node.md]).
- The underlying mathematical transformations: handled by `Affine` ([../core/quads/affine.md]).
- The structure of the drawing batch: defined in `QuadBatch` ([../core/quads/quad-batch.md]).
- Text rendering logic: handled by `TextBlock` ([../text/text-block.md]) and `TextLayout` ([../text/text-layout.md]).

## How it works
### Initialization and Setup
1. Call `begin(pixels: number)`: Clears the internal `QuadBatch`, sets `this.pixels` to the provided value, and resets `this.complete` and `this.shade`.
2. Call `use(node: UiNode, shade: UiShade = null)`: Sets the current transformation matrix (`this.matrix`), opacity (`this.opacity`), clipping region (`this.clip`), and the element's shade (`this.shade`) based on the provided `UiNode`.
3. Call `box(style: UiBoxStyle, turn = 0)`: Calculates the final quad properties, applies shading via `this.shaded()`, and adds the resulting quad to `this.batch` using the current matrix, opacity, and clip. If `turn` is non-zero, it calculates a rotated matrix before adding the quad.
4. Call `image(texture: WebGLTexture, style: UiBoxStyle)`: Calculates a color adjustment based on `this.shade` and adds the image quad to `this.batch`, specifying the `texture`.
5. Call `text(block: TextBlock, style: TextStyle, layout: TextLayout, x = 0, y = 0)`: Calculates a new matrix if offsets (`x` or `y`) are provided, and then calls `block.paint()` passing the batch, style, layout, and current rendering context parameters. If `block.paint()` returns falsy, `this.complete` is set to `false`.

### Calculating Bounded Area
1. Call `within(node: UiNode, margin: number)`: Calculates a new clipping region by transforming the node's matrix by an affine translation (`[1, 0, 0, 1, margin, 0]`) and then intersecting the resulting bounds with the node's original clip (`node.clip`).

## Changing it
### Modifying how shades affect colors
1. Locate the `shaded(color: QuadColor)` method.
2. Adjust the mixing logic within `mix(i: number)` to change how the shade color interacts with the base color.
3. Ensure the logic correctly handles the case where `this.shade` is null (returns original color).

### Changing box rotation behavior
1. Modify the `box` method.
2. Adjust the calculation of the `turned` matrix when `turn` is non-zero, specifically within `Affine.multiply(this.matrix, Affine.about(...))`.
3. Verify that the resulting quad is added to the batch with `x: 0, y: 0` in the rotated context.

## Contracts & pitfalls
- The `UiPainter` relies on `this.matrix`, `this.opacity`, and `this.clip` being correctly set via `use()` before drawing any element.
- `this.complete` is set to `false` if `text()` fails to paint its contents, indicating an incomplete frame.
- The `image()` method assumes that if `this.shade` exists, the color adjustment factor `k(i)` is calculated using the alpha channel (`s[3]`) of the shade.
- The `within()` method relies on `Affine.bounds` correctly calculating the bounds after the affine transformation.

## Configuration
No configuration.
