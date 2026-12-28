# Font Management (`src/text/font.ts`)

This file manages the loading, caching, and rendering characteristics of various font styles (weight, slant) by interfacing with a shared glyph atlas and rendering pipeline.

## Look here to
- How to load a specific font file URI (`asset://...` or URL) into the system.
- Where to check the rendering budget (`FRAME_BUDGET` vs `LOADING_BUDGET`) when requesting a glyph.
- How to retrieve a cached `Font` instance given a `FontChoice`.
- What happens when a font file fails to load during initialization.

## Not here
- The definition of a character glyph structure (`Glyph` interface).
- The implementation details of the drawing mechanism (`CanvasGlyphSource`).
- The logic for managing font family registration (`FontFace` API usage).

## How it works
### Font Instantiation and Retrieval
1. A `Font` instance is requested via `Font.get(choice)`.
2. If no instance exists for the key `${choice.font}|${choice.weight}|${choice.italic}`, a new `Font` is created, which immediately starts tracking its loading process via `LoadingWork.track(this.load())`.
3. The `load()` method determines the CSS family string: if `choice.font` is a file, it calls `Font.familyOf(font)` to resolve the font name; otherwise, it defaults to 'system-ui, sans-serif'.
4. The CSS string is constructed using `weight`, `italic`, and the resolved family.
5. Font metrics are retrieved using `Font.source.metrics(this.css)` to set `ascent` and `descent`.
6. The font is marked `ready = true`.

### Glyph Drawing Flow
1. A glyph is requested via `glyph(character)`.
2. If the glyph is cached in `this.glyphs`, it is returned immediately.
3. If the frame budget (`FRAME_BUDGET` or `LOADING_BUDGET`) is exceeded, `LoadingWork.goesOn()` is called, and `undefined` is returned, deferring the draw to the next frame.
4. If within budget, `Font.source.advance()` and `Font.source.draw()` are called to generate the image and advance value.
5. If an image is returned, `DistanceField.from()` is used, and the glyph slot is added to `GlyphAtlas.shared.add()`.
6. The glyph data is stored in `this.glyphs`, and `Font.spent` is updated by the time taken.

### Font Family Resolution Flow
1. `Font.familyOf(uri)` is called to resolve a font URI to a registered font family name.
2. It checks `Font.families` cache. If missing, it creates an async operation.
3. A unique name (`omega-font-N`) is generated.
4. A `FontFace` is created using `Resources.for().loadBinary(uri)` and added to `document.fonts`.
5. The promise for the family name is stored in `Font.families` for future lookups.

## Changing it
### Modifying the Glyph Drawing Budget
1. Change the constant `FRAME_BUDGET` or `LOADING_BUDGET` in `src/text/font.ts`.
2. If the change affects how rendering is throttled, ensure the rendering pipeline consuming `glyph()` respects the new budget limits.

### Changing Font Loading Behavior on Failure
1. Modify the `catch` block within `Font.familyOf(uri)` in `src/text/font.ts`.
2. If you wish to persist a failure state instead of letting the next request retry, you must introduce a mechanism to track failed URIs outside of `Font.families`.

## Contracts & pitfalls
- The `Font` instance is a singleton per `FontChoice` key; do not create new instances manually if you intend to reuse cached state.
- The `glyph()` method returns `undefined` if the frame budget is exceeded; the caller must handle this by retrying in the next frame.
- `Font.familyOf` uses a global cache (`Font.families`); failure to load a font URI is transient and will be retried on subsequent calls unless the cache is manually cleared.
- `Font.source` is a static instance (`CanvasGlyphSource`); changes to its internal state or behavior will affect all fonts globally.

## Configuration
No configuration.
