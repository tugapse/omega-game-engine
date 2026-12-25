# GlyphSource (`src/text/glyph-source.ts`)

This file defines the interfaces and implementation for generating character glyph data (pixel coverage) using the browser's 2D canvas context.

## Look here to
- determine the pixel dimensions used for character drawing and distance calculation
- implement a custom glyph source that doesn't rely on `CanvasGlyphSource`
- find the logic for calculating character bounding boxes and advance widths
- understand how font changes affect the internal state of `CanvasGlyphSource`
- see how character coverage data is extracted from the canvas image data

## Not here
- The definition of `CanvasRenderingContext2D` or `document.createElement`
- The specific implementation details of how `Uint8Array` coverage data is used elsewhere

## How it works
### Initializing CanvasGlyphSource
1. `CanvasGlyphSource` is instantiated, initializing `context` to `null` and `font` to `''`.
2. When `metrics`, `advance`, or `draw` is called, the private method `use(font)` is invoked.
3. `use(font)` checks if `this.context` exists; if not, it creates a canvas of size `GLYPH_SIZE * 2` and gets the 2D context.
4. `use(font)` checks if `this.font` matches the requested `font`; if not, it sets `this.context.font`, `this.context.textBaseline`, and `this.context.fillStyle`, updating `this.font`.
5. The initialized or updated context is returned.

### Drawing a Glyph
1. `draw(font, character)` calls `this.use(font)` to get the context `c`.
2. It measures the character using `c.measureText(character)` to get bounding box coordinates (`left`, `right`, `top`, `bottom`).
3. It checks if the character has any area (`right <= left || bottom <= top`); if not, it returns `null`.
4. It calculates the required width and height, adding `GLYPH_SPREAD * 2` padding.
5. It checks if the canvas dimensions are sufficient; if not, it resizes the canvas, resets `this.font` to `''`, and calls `this.use(font)` again.
6. It clears the canvas (`c.clearRect`).
7. It draws the character using `c.fillText` at an offset determined by padding and bounding box.
8. It extracts the pixel data using `c.getImageData` and converts the alpha channel (`pixels[i * 4 + 3]`) into the `coverage` `Uint8Array`.
9. It returns the `GlyphImage` structure.

## Changing it
### Changing the default drawing size
1. Modify the constant `GLYPH_SIZE` at the top of the file.
2. Update the canvas creation size within `CanvasGlyphSource.use()` to match the new `GLYPH_SIZE`.
3. Update the canvas resizing logic within `CanvasGlyphSource.draw()` to use the new `GLYPH_SIZE`.

### Adjusting the padding/outline spread
1. Modify the constant `GLYPH_SPREAD`.
2. Update the padding calculation within `CanvasGlyphSource.draw()` where `pad` is defined.

## Contracts & pitfalls
- The canvas context is initialized with `willReadFrequently: true` in `CanvasGlyphSource.use()`.
- Resizing the canvas in `CanvasGlyphSource.draw()` forces a reset of `this.font` to `''`, meaning subsequent calls must re-establish the font context.
- The `coverage` array stores the alpha channel (0-255) of the pixel data.
- `metrics` relies on measuring 'Mg' for ascent/descent, which might not be universally representative for all fonts.

## Configuration
No configuration.
