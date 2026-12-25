# TextBlock (`src/text/text-block.ts`)

This file manages the layout calculation and subsequent rendering of text blocks, converting styled text into drawable quad batches.

## Look here to
- How do I force a text block to recalculate its layout even if the input parameters haven't changed?
- Where is the logic to determine if a text block is ready to be painted?
- How is the final `AffineMatrix` adjusted to ensure the first line snaps to a whole pixel?
- What are the parameters that define the text's appearance and bounding box for layout?

## Not here
- The definition of a `TextStyle` or `TextBox` structure: these are types used as inputs.
- The specific implementation of font loading or glyph retrieval: handled by `Font.get(style)`.
- The structure of the quad batch itself: defined in [core/quads/quad-batch.md](/core/quads/quad-batch.md).

## How it works
### Calculating TextLayout
1. Input `style` and optional `box` (TextBox) are received by `layout()`.
2. `Font.get(style)` is called to retrieve the font; if `font.ready` is false, `null` is returned.
3. A unique `key` string is constructed from all relevant style and box parameters.
4. If the `key` differs from `this.key` or if `this.kept` is null, a new `TextLayout` is created using `TextLayout.of()`, and `this.key` is updated.
5. The calculated `this.kept` layout is returned.

### Painting Text Quads
1. `paint()` is called with a `QuadBatch`, `style`, `layout`, and `paint` parameters.
2. The code iterates over `layout.glyphs`, retrieving the corresponding `Glyph` from `font.glyph(g.character)`. If any glyph is missing, `complete` is set to false.
3. The `TextBlock.snapped()` static method calculates the final `AffineMatrix`.
4. The `add()` helper function is used to add glyph quads to the `batch` for each character.
5. If `style.shadow` is present, shadow quads are added first, using `style.shadowOffset`.
6. Outline quads are added next (if `outline > 0`), using `around` color.
7. Finally, the main color quads are added.
8. The function returns `complete`, indicating if all characters were successfully processed.

### Snapping Matrix
1. `snapped()` is called to adjust the matrix if `paint.pixels` is set and the matrix is not already fully defined.
2. It calculates the expected Y position of the first glyph using the matrix and `paint.pixels`.
3. It modifies the translation component of the matrix (`m[5]`) to round the Y position to the nearest whole pixel.

## Changing it
### Adjusting Layout Recalculation Triggers
1. Modify the list of parameters used to construct the `key` inside `layout()`.
2. Ensure that any new parameter influencing layout is added to the array joined by `'|'`.
3. If a new dependency is required for layout, update the `TextLayout.of()` call in `layout()`.

### Modifying Glyph Rendering Logic
1. Adjust the `add()` helper function within `paint()` to change how UV coordinates or quad properties are calculated.
2. If changing how shadows are drawn, modify the shadow calculation block, potentially altering how `outline` or `soft` are derived from `style`.
3. If changing the base color application, modify the final `add()` call for the primary color.

## Contracts & pitfalls
- The `layout()` method relies on `Font.get(style)` returning a font object where `font.ready` is true for successful layout.
- The `paint()` method assumes that if `layout.glyphs` is populated, the corresponding `Glyph` can be retrieved from `font.glyph()`; failure to find a glyph sets `complete` to false.
- The `TextBlock.snapped()` method requires `paint.pixels` to be present and the matrix to be partially defined (`!m[1] || m[2]`) to apply pixel snapping logic.
- The `paint()` method relies on `style.color` and `style.outlineColor` having a `.toVec4()` method available on them.

## Configuration
No configuration.
