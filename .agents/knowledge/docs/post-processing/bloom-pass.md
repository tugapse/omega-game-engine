# BloomPass (`src/post-processing/bloom-pass.ts`)

This file manages the bloom effect by iteratively downsampling bright areas and then upsampling them to create a glowing effect that is returned as a `RenderTarget`.

## Look here to
- How to calculate the correct number of downsampling levels for a given screen size?
- How to initialize or reuse the `FullscreenProgram` instances for downsampling and upsampling?
- What parameters in `BloomLook` affect the downsampling threshold and scattering during the bloom pass?
- How to change the initial scaling factor for the downsampling process (the `light` boolean)?
- Where is the `BloomPass` instance cleaned up?

## Not here
- The definition of the bloom thresholds or scattering values: these are in `BloomLook`.
- The structure of the pyramid of render targets: this is managed by `PostTargets`.
- The specific GLSL shader code used: this is referenced from `ShaderSources`.

## How it works
### Downsampling Pass (Creating the Pyramid)
1. The `render` method determines the initial downsampling factor (`smaller` is 4 if `light` is true, 2 otherwise) and calculates the initial dimensions.
2. It generates a pyramid of `RenderTarget`s using `targets.pyramid` based on the calculated dimensions and supported float format.
3. The `down` program is initialized (or reused) and configured with `look.threshold` and a derived softness factor.
4. The source `RenderTarget` is iteratively passed through the `down` program, drawing into each subsequent target in the pyramid (`sizes.forEach`), where the output of one iteration becomes the input (`from = to`).

### Upsampling Pass (Recombining the Bloom)
1. The `up` program is initialized (or reused) and configured with `look.scatter`.
2. The blending mode is enabled (`gl.BLEND`) using `SRC_ALPHA` and `ONE_MINUS_SRC_ALPHA`.
3. The loop iterates backward through the pyramid (from largest to smallest, excluding the smallest), drawing the larger target's texture into the smaller target using the `up` program.
4. The blending mode is disabled after the loop.
5. The final, combined bloom result is the smallest target in the pyramid (`sizes[0]`).

## Changing it
### Adjusting Bloom Pyramid Depth
1. Modify the `MAX_LEVELS` constant if the maximum desired depth needs to change.
2. Update the `BloomPass.levels` static method if the logarithmic calculation needs adjustment.
3. Ensure `PostTargets.pyramid` is aware of the new maximum depth if it relies on this constant.

### Changing Initial Downsampling Scale
1. Modify the logic within `render` where `smaller` is set: `const smaller = light ? 4 : 2,`.
2. If changing this affects the required texture format, update the call to `targets.pyramid` to reflect the change in `RenderTarget.supportsFloatColor(gl)`.

## Contracts & pitfalls
- The `render` method assumes `source` is a valid `RenderTarget` containing linear light data.
- The `down` and `up` programs must be initialized only once per `BloomPass` instance, relying on the lazy initialization (`this.down ??= ...`).
- The upsampling loop relies on the pyramid structure being correctly ordered by `targets.pyramid` (largest to smallest index).
- The blend function (`gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA`) is hardcoded for the upsampling pass and must not be altered if the desired blending behavior changes.

## Configuration
No configuration.
