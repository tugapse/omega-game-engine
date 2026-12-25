# GlyphAtlas (`src/text/glyph-atlas.ts`)

This file manages the packing of character pixel data into texture atlases, allowing multiple fonts to share a single texture resource across different WebGL contexts.

## Look here to
- How to add a new character's pixel data to the atlas and get its location.
- Where to find the texture handle for the atlas, given a specific WebGL context.
- How the atlas handles running out of space (hitting `MAX_PAGES`).
- What the `ATLAS_SIZE` constant controls for texture dimensions.

## Not here
- Font-specific glyph data storage: This class aggregates data across all fonts.
- WebGL context creation or management: It consumes existing `WebGL2RenderingContext` objects.

## How it works
### Adding a Glyph
1. Call `GlyphAtlas.shared.add(pixels, width, height)` to submit character data.
2. `add` calls `shelfFor(width, height)` to determine placement.
3. If a suitable `Shelf` is found, the slot is recorded, and the pixel data is copied into the corresponding page buffer within `this.pages`.
4. If no shelf fits, `shelfFor` attempts to create a new shelf via `newShelf`.
5. `newShelf` checks if `MAX_PAGES` is reached; if so, it warns and returns `null` if the atlas is already full.
6. If space is available, a new page buffer is created, and the shelf is recorded.

### Retrieving the Texture
1. Call `GlyphAtlas.shared.texture(gl)` with a `WebGL2RenderingContext`.
2. The method checks `this.textures` to see if a texture already exists for that `gl`.
3. If no texture exists, a new `AtlasTexture` is initialized and stored in `this.textures`.
4. It checks if the number of slots (`this.slots.length`) matches the number of sent slots (`t.sent`).
5. If the page count has increased, `allocate(gl, t)` is called to create or resize the underlying `WebGLTexture` array and upload existing page data.
6. If the page count is stable, `send(gl, this.slots[t.sent])` is called iteratively to upload the pixel data for the next un-sent glyph slot.

## Changing it
### Adjusting Atlas Size or Page Limit
1. Modify the `ATLAS_SIZE` constant if the required texture resolution needs changing.
2. Modify the `MAX_PAGES` constant to change the hard limit on the number of texture pages.
3. If changing the size requires updating how pixels are mapped, review `add` and `send` to ensure coordinate calculations remain correct relative to `ATLAS_SIZE`.

## Contracts & pitfalls
- The `add` method returns `null` if the atlas is full (`MAX_PAGES` reached) or if no shelf can accommodate the dimensions.
- The `texture` method relies on the caller providing a valid `WebGL2RenderingContext` (`gl`).
- Pixel data must be provided row by row in `Uint8Array` format, matching the expected `width` and `height`.
- The `shelfFor` logic prioritizes existing shelves that fit, but if the best fit is too tall (more than 1.5x the requested height), it attempts to create a new shelf.
- The `newShelf` function rounds requested heights up to the nearest multiple of 8, capped at `ATLAS_SIZE`.

## Configuration
No configuration.
