# DepthOfFieldPass (`src/post-processing/depth-of-field-pass.ts`)

This class manages the entire depth of field rendering pipeline, calculating and applying blur effects based on scene depth and camera focus parameters.

## Look here to
- How to change the number of sampling points used for the blur based on quality settings?
- Where to modify the maximum blur radius (`WIDEST`) for the depth of field effect?
- How to adjust the focus range (`look.range` and `look.distance`) for the `sharp` calculation?
- What inputs are required to run the `render` method for depth of field processing?
- How to ensure the pipeline cleans up GPU resources after use?

## Not here
- The definition of `DepthOfFieldLook` structure: defined in `./post-look`.
- The specific shader logic for focus small, near, blur, or mix: defined in `shaders/shader-sources.ts`.
- The implementation details of `RenderTarget` or `FullscreenProgram`: see [core/render/render-target.md](/core/render/render-target.md) and [core/render/fullscreen-program.md](/core/render/fullscreen-program.md).

## How it works
### Initializing the Pass
1. The `DepthOfFieldPass` is instantiated with a `WebGL2RenderingContext` (`gl`).
2. The `render` method is called, taking `source`, `depth`, `look`, `camera`, `targets`, and `quality` as input.
3. If the calculated blur intensity (`most`) is too small or if the `source` lacks color or does not support float color, the original `source` is returned immediately.
4. If `this.programs` is null, all four required `FullscreenProgram` instances (`small`, `near`, `blur`, `mix`) are initialized using shaders from `ShaderSources`.
5. The inverse projection matrix (`this.fromClip`) is calculated from the `camera.projectionMatrix`.
6. The required intermediate `RenderTarget`s (`half`, `squares`, `blurred`, `result`) are created via `targets.picture()`.
7. The `small` pass is executed using `this.start(small, half, source, depth, look)` and `small.draw()`.
8. The `near` pass is executed using `this.start(near, squares, ...)` and `near.draw()`, using `half.colorTexture` as input.
9. The `blur` pass is executed using `this.start(blur, blurred, ...)` and `blur.draw()`, using `half.colorTexture` and `squares.colorTexture` as inputs, and setting `u_points` based on `quality`.
10. The final `mix` pass is executed using `this.start(mix, result, ...)` and `mix.draw()`, using `blurred.colorTexture` as input.
11. The final `result` RenderTarget is returned.

### Starting a Render Pass
1. The private `start` method binds the target `to`, uses the specified `program`, binds the `source.colorTexture` (slot 0) and `depth` texture (slot 1).
2. It sets the inverse clip matrix (`u_fromClip`) and screen dimensions (`u_grid`).
3. It calculates and sets the sharp focus range (`u_sharp`) using `DepthOfFieldPass.sharp(look)`.

## Changing it
### Adjusting Blur Quality based on `PostQuality`
1. Modify the `POINTS` object constants in this file to change the default sampling counts for `full` or `light`.
2. If the logic for choosing between `POINTS.full` and `POINTS.light` needs to change, update the conditional check within the `blur.draw()` call in `render`.

### Changing the Blur Radius Scaling
1. Modify the `WIDEST` constant to change the base radius of the widest blur effect.
2. If the scaling factor applied to the height needs adjustment, modify the calculation of `most` in the `render` method.

### Modifying the Focus Range Calculation
1. To change how the sharp start/stop points are derived, modify the static `DepthOfFieldPass.sharp` method.
2. Ensure that any change to `look.range` or `look.distance` is documented, as these values are consumed by the `mix` and `small` passes.

## Contracts & pitfalls
- The `render` method requires `source.color` to be available and `RenderTarget.supportsFloatColor(gl)` to be true for the effect to run; otherwise, it returns the original source untouched.
- The `start` method assumes `depth` texture, if provided, is correctly formatted for depth reading by the shaders.
- The `mix` pass relies on `most` being correctly calculated and passed as `u_most` to blend the blurred result with the original source.
- The `dispose` method must be called to release all `FullscreenProgram` resources.

## Configuration
No configuration.
