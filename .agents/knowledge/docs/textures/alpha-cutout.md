# AlphaCutout (`src/textures/alpha-cutout.ts`)

This file determines if a color texture requires alpha cutout based on its pixel distribution, returning a cutoff value or zero.

## Look here to
- determine if a texture has holes suitable for alpha cutout
- find the default alpha cutoff value used for textures
- check how the texture's pixel data is sampled for analysis
- understand the conditions under which `cutoffFor` returns 0

## Not here
- texture loading logic: handled by the `Texture` class ([./texture.md](/src/textures/texture.md)).
- canvas/DOM manipulation: handled internally within `pixels`.

## How it works
### Determining Cutoff for a Texture
1. Call `AlphaCutout.cutoffFor(texture)` which attempts to load the texture via `await texture.load()`.
2. If loading succeeds, it calls `AlphaCutout.pixels(texture.picture)` to sample the texture data.
3. If `pixels` is returned and `AlphaCutout.hasHoles(pixels)` returns true, `DEFAULT_ALPHA_CUTOFF` is returned.
4. If any step fails (e.g., loading fails, or `pixels` is null), the function catches the error and returns 0.

### Analyzing Pixel Data
1. `AlphaCutout.pixels` checks if the texture image has width/height and if `document` is defined.
2. If valid, it creates a canvas, sizing it to `Math.min(image.width, SAMPLE_SIZE)` and `Math.min(image.height, SAMPLE_SIZE)`.
3. It draws the texture onto the canvas and returns the raw pixel data from `context.getImageData()`.

## Changing it
### Adjusting the Hole Detection Thresholds
1. Modify the constants `CLEAR` (26), `SOLID` (230), or `MIN_CLEAR` (0.001) to change the criteria for classifying pixels as clear or solid.
2. If changing these constants affects how `AlphaCutout.hasHoles` behaves, test against edge-case texture inputs.

### Changing the Default Cutoff Value
1. Modify the `DEFAULT_ALPHA_CUTOFF` constant.
2. Ensure that any consuming code relying on this default value is updated if the new value changes the expected rendering behavior.

## Contracts & pitfalls
- `hasHoles` relies on the assumption that the input `rgba` array is structured as RGBA bytes (4 bytes per pixel).
- `cutoffFor` assumes that if `texture.load()` fails, a cutoff of 0 is the correct fallback behavior.
- The `pixels` method limits texture sampling to `SAMPLE_SIZE` (256x256), meaning very large textures are downsampled before analysis.
- The logic in `hasHoles` requires `solid > total - clear - solid` to be true, which implies a significant portion of pixels must be neither clear nor solid.

## Configuration
No configuration.
