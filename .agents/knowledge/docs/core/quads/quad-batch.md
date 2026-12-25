# QuadBatch (`core/quads/quad-batch.ts`)

This file manages the collection and batching of various drawable rectangles (quads) for efficient rendering, handling different types like boxes, images, and glyphs.

## Look here to
- How do I add a new type of drawable element to the batch?
- Where do I set the default appearance for a quad if I don't specify all properties?
- How is the rendering data prepared for the GPU when calling `add`?
- What happens when the internal data buffer runs out of space?
- How do I reset the batch for a new frame?

## Not here
- The definition of `AffineMatrix`: found in `./affine`.
- The definition of `WebGLTexture`: assumed external type.
- The specific rendering logic: this class prepares data, but rendering is external.

## How it works
### Initializing and Clearing the Batch
1. Call `QuadBatch.clear()` to reset `count` to 0, clear `runs`, and increment `version`.

### Adding a Quad
1. Call `QuadBatch.add(quad, matrix, opacity, clip, texture)` with the desired quad properties.
2. If `opacity` is non-positive or `width`/`height` are zero, the call returns immediately.
3. If the internal `data` buffer is too small, `this.grow()` is called to double the buffer size.
4. The transformation matrix (`matrix`) is used to calculate the world-space position (`x`, `y`) of the quad, and the quad's properties are written sequentially into the `data` array starting at offset `count * QUAD_FLOATS`.
5. `QuadBatch.color` is used three times to write the base color, color2, and borderColor into the data.
6. Specific fields (`radius`, `border`, `gradient`, `kind`, `page`, `outline`, `softness`, `fillStart`, `fillAmount`) are populated based on the `quad` input.
7. The clip rectangle is written to the data.
8. `this.extendRun()` is called to manage texture grouping.
9. `this.count` is incremented.

### Extending Texture Runs
1. `extendRun(texture)` checks the last run in `this.runs`.
2. If the last run exists and the incoming `texture` is `undefined` or matches the run's texture (or both are null), the run's `count` is incremented.
3. Otherwise, a new `QuadRun` is pushed to `this.runs`, starting a new texture group.

## Changing it
### Increasing the maximum number of quads per batch
1. Modify the initial size of `data` in `QuadBatch` (currently `QUAD_FLOATS * 64`).
2. If the new size is smaller than the current usage, ensure `grow()` logic handles the transition correctly, though this is unlikely if increasing.

### Changing the default quad appearance
1. Modify the `DEFAULTS` constant in `core/quads/quad-batch.ts`.
2. If the change affects how `add` behaves, ensure the logic inside `add` correctly handles the merged properties (`{ ...DEFAULTS, ...quad }`).

## Contracts & pitfalls
- The `data` array is a `Float32Array` of size `QUAD_FLOATS * 64` initially, and it doubles upon overflow via `grow()`.
- The `add` method assumes that if `kind` is `QuadKind.Glyph`, the fields at indices `o + 31` are 0, and if it is not a glyph, the fields at indices `o + 28` and `o + 30` are 0.
- The `extendRun` logic requires that if `texture` is `undefined`, it is treated as matching any existing run's texture, or creating a null texture run if no runs exist.
- The `QuadBatch.color` helper multiplies the input `color[3]` (alpha) by the provided `opacity`.

## Configuration
No configuration.
