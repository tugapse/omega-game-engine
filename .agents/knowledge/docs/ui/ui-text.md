# UiText (`src/ui/ui-text.ts`)

This class implements the visual representation and layout logic for displaying text within a UI element.

## Look here to
- How to adjust the text wrapping behavior in `UiText`?
- Where is the logic to calculate the required size for a `UiText` element?
- What properties control the text's visual appearance, such as shadow or alignment?
- How does the `UiText` element render itself using a `UiPainter`?

## Not here
- The definition of `TextStyle` fields: see [text/text-style.ts](/text/text-style.md).
- The specific implementation of text layout calculations: see [text/text-block.ts](/text/text-block.md).
- The definition of alignment and overflow enums: see [text/text-layout.ts](/text/text-layout.md).

## How it works
### Calculating required size
1. Call `fitSize(width)` which uses `this._measured.layout(this, { width, wrap: this.wrap && width !== undefined })` to determine the layout dimensions.
2. If `layout` is returned, return `{ x: Math.ceil(layout.width), y: Math.ceil(layout.height) }`.

### Painting the text
1. Call `paint(painter, node)` which uses `this._block.layout(this, { width: node.width, height: node.height, wrap: this.wrap, overflow: this.overflow, verticalAlign: this.verticalAlign, minSize: this.minSize })` to get the layout.
2. If `layout` is present, call `painter.text(this._block, this, layout)` to render the text.
3. If `layout` is null, set `painter.complete = false`.

## Changing it
### Modifying text rendering behavior
1. Change the `wrap` property to alter line wrapping behavior.
2. Update the `overflow` property to change how text exceeding bounds is handled.
3. Modify `minSize` to change the minimum allowed size before scaling occurs.
4. Adjust shadow properties (`shadow`, `shadowColor`, `shadowOffset`, `shadowBlur`) to change the text shadow effect.

## Contracts & pitfalls
- The `fitSize` method relies on `this._measured.layout` to correctly calculate dimensions based on current properties.
- The `paint` method relies on `this._block.layout` to provide a valid layout before calling `painter.text`.
- `savedFields` includes `blocksPointer`, which implies external state management relies on this field being present.

## Configuration
No configuration.
