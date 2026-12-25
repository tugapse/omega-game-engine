# Font Management (`src/text/font.ts`)

This file manages font loading, caching, and glyph generation for rendering text, handling different font choices (weight, style) and loading font files from assets or the system.

## Look here to
- How to load a specific font file URI (e.g., `asset://...`) into the system?
- Where is the glyph generation budget (`FRAME_BUDGET`) checked during rendering?
- How to retrieve a specific `Font` instance given a `FontChoice`?
- How to force a reload of all cached fonts if font files have changed?
- What is the difference between `Font.get()` and `Font.isFile()`?

## Not here
- The definition of a character's glyph properties (`Glyph` interface) is defined here, but its usage in rendering is elsewhere.
- The actual drawing logic for characters is delegated to `Font.source` (which uses `CanvasGlyphSource`).
- The shared atlas management is handled by `GlyphAtlas.shared`.

## How it works
### Font Instance Retrieval
1. A caller requests a `Font` instance using `Font.get(choice)`.
2. A unique key (`${choice.font}|${choice.weight}|${choice.italic}`) is generated.
3. If the key exists in `Font.fonts`, the cached `Font` object is returned.
4. If not found, a new `Font` instance is created, which immediately initiates the `load()` process via its constructor.

### Font Loading Flow
1. The `Font` constructor calls `this.load()`.
2. `load()` checks if `font` is a file using `Font.isFile(font)`.
3. If it is a file, `Font.familyOf(font)` is called to resolve the font's family name, which involves loading the binary resource via `Resources.for().loadBinary(uri)` and adding it to `document.fonts`.
4. If loading succeeds, `this.css` is constructed, and metrics are retrieved from `Font.source.metrics(this.css)` to set `ascent` and `descent`.
5. If loading fails, `this.failed` is set to true, and the system font is used.

### Glyph Generation Flow
1. A caller requests a glyph using `font.glyph(character)`.
2. It first checks if the glyph is already in `this.glyphs`.
3. It checks if `Font.spent` exceeds `FRAME_BUDGET`. If so, it returns `undefined` (deferring the draw).
4. If not cached and within budget, `Font.source.advance()` and `Font.source.draw()` are called.
5. If `image` is returned, `DistanceField.from()` is used, and the glyph is added to `GlyphAtlas.shared.add()`.
6. The time taken is recorded in `Font.spent`, and the glyph is stored in `this.glyphs`.

## Changing it
### Adjusting Glyph Drawing Budget
1. Modify the constant `FRAME_BUDGET` at the top of the file to change the maximum time allowed per frame for glyph drawing.
2. If the budget change requires different timing logic, update the check inside `Font.glyph(character)` to use the new value.

### Modifying Font File Detection
1. Change the regular expression in `Font.isFile(font)` to alter which string patterns are considered font file URIs.
2. If the detection logic changes, ensure that `Font.get()` still correctly handles the resulting `FontChoice` keys.

## Contracts & pitfalls
- The `Font` instance is static per `FontChoice` key; do not create new instances manually unless you intend to bypass caching.
- `Font.glyph()` returns `undefined` if the `FRAME_BUDGET` is exceeded; the caller must handle this by retrying in the next frame.
- The `Font.familyOf` process is asynchronous and relies on `FontFace` and `document.fonts` being available in the execution environment.
- `Font.clear()` must be called if font assets are known to have changed, as it invalidates all cached `Font` objects.

## Configuration
No configuration.
