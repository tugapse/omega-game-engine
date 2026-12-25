# TextLayout (`src/text/text-layout.ts`)

This file is responsible for calculating the precise geometric placement (glyphs) and overall dimensions of a string of text given a specific font and layout constraints.

## Look here to
- How to calculate the final `TextLayout` object from raw text, font, and options?
- Where is the logic for text wrapping (`wrap`) and ellipsis (`overflow`) implemented?
- How to determine the character position (`caret`) within the laid-out text?
- What are the constraints on `TextLayoutOptions` when calculating the final size using `minSize`?

## Not here
- The definition of a font's metrics (`FontMeasures`) is an interface used by this module.
- The segmentation of complex characters is handled by the imported `SegmenterClass` (via `Intl`).

## How it works
### Creating a TextLayout instance
1. `TextLayout.of(text, font, o)` is called to initiate layout.
2. `TextLayout.characters(text)` converts the input string into an array of characters, using `segmenter` if the text contains non-ASCII characters.
3. If `o.minSize` is present and conditions are met, a binary search loop (8 iterations) is executed to find the optimal `size` that fits within `o.width` and `o.height`.
4. A private constructor is called with the determined `size`.
5. The constructor calculates `lineHeight` and then calls `this.lines(characters)` to determine line breaks.
6. If `o.overflow` is `'ellipsis'`, `this.cut(lines)` is called to truncate lines and append '…'.
7. The final dimensions (`width`, `height`, `top`) are calculated based on the lines.
8. `lines.forEach(...)` iterates over the resulting lines, calling `this.place(line, y)` to calculate and store each `PlacedGlyph`.

### Calculating Character Position (`caret`)
1. `caret(index)` searches `this.glyphs` for a glyph whose index is greater than or equal to the requested `index`.
2. If found, it returns the glyph's position adjusted by the font's ascent.
3. If not found, it checks the last glyph to calculate the position immediately after it.
4. If no glyphs exist, it calculates the position based on the box alignment (`o.align`).

### Measuring Text Width (`measure`)
1. `measure(characters)` iterates through the provided character array.
2. For each character, it calls `this.step(character, next)` to get the advance width, summing these values.
3. It subtracts the total letter spacing to return the final width.

### Determining Line Breaks (`lines`)
1. The function iterates through the characters, tracking the current `width`.
2. If a character is `\n`, `end(i, i + 1)` is called to finalize the current line and start a new one.
3. If `width` exceeds the `limit` (defined by `o.wrap` and `o.width`), a break is forced at the last possible space (`lastBreak`).
4. `end(to, next)` finalizes a line, records its characters and width, and resets counters for the next line.
5. After the loop, `end(characters.length, characters.length)` ensures the final line is processed.

### Truncating Lines (`cut`)
1. `cut(lines)` determines the maximum number of lines (`room`) that fit within the specified `height`.
2. It slices the lines to keep only those within the calculated `room`.
3. For the last kept line (if lines were cut), it iteratively removes characters from the end until the measurement including '…' exceeds the width constraint, then appends '…'.

## Changing it
### Adjusting how text wraps when `wrap: true`
1. Modify the `limit` calculation inside `lines()` to change how the width constraint is applied.
2. If the wrapping logic needs to change how it handles spaces, modify the `end()` helper function within `lines()`.
3. Test changes by ensuring `this.measure()` still correctly calculates the width of the resulting segments.

### Changing the ellipsis behavior in `TextLayout.of`
1. Modify the logic within `TextLayout.of()` to pass different options to the constructor if the binary search fails or if the initial fit check is bypassed.
2. If you want to change how the final size is determined when `minSize` is used, modify the binary search loop bounds or the `fits` predicate.

## Contracts & pitfalls
- The `FontMeasures` interface must provide accurate `advance` and `kerning` values relative to the `size` parameter used in `TextLayout`.
- The binary search in `TextLayout.of` assumes that if a size fits, any smaller size will also fit, and if it doesn't fit, any larger size will also not fit (monotonicity).
- The `lines()` method's handling of spaces (`lastBreak`) is complex; changing this risks incorrect line breaking, especially around spaces that are not followed by a breakable character.
- The `caret()` method assumes that if no glyphs exist, the alignment logic based on `o.width` is sufficient for positioning.

## Configuration
No configuration.
