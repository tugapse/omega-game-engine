# AutoExposurePass (`src/post-processing/auto-exposure-pass.ts`)

This file implements the automatic exposure adjustment pass, calculating the average brightness of a scene and simulating an eye's adaptation to that light level across multiple rendering steps.

## Look here to
- How to change the number of downsampling steps used for light averaging (SIDES array).
- Where to implement custom logic for the light shrinking or adaptation shaders.
- How to control the speed and initial state of the eye adaptation curve.
- What to do when the rendering context does not support float color targets.

## Not here
- The definition of the light shrinking or adaptation shaders themselves ([shaders/shader-sources.md]).
- The structure of the `RenderTarget` or `FullscreenProgram` ([core/render/render-target.md], [core/render/fullscreen-program.md]).
- The specific values for `look.darken` or `look.brighten` (these are set in `AutoExposureLook`).

## How it works
### Light Shrinking Flow
1. The `render` method first checks if `RenderTarget.supportsFloatColor(gl)` is true; otherwise, it returns `null`.
2. It initializes or retrieves the `shrink` `FullscreenProgram`.
3. It iterates through `SIDES` ([64, 16, 4]), using the previous result (`from`) as the input texture.
4. In each iteration, a new target (`to`) is created using `targets.picture(\`light ${side}\`, side, side, 'rgba16f')`.
5. The `shrink` program is bound, configured with specific uniforms (`u_step`, `u_first`), and drawn, updating `from` to `to`.

### Eye Adaptation Flow
1. After shrinking, the `adapt` `FullscreenProgram` is initialized or retrieved.
2. It retrieves the `before` and `now` targets from `targets.picture` using the current eye state (`eye.latest`, `1 - eye.latest`).
3. The `adapt` program is bound, configured with uniforms derived from `look` and `AutoExposurePass.part(eye.at === null ? null : time - eye.at, look.speed)`.
4. The program is drawn, resulting in the final exposure value in the `now` target.
5. The eye state (`eye.latest` and `eye.at`) is updated using the current `time`.

## Changing it
### Modifying the Light Averaging Resolution
1. Change the `SIDES` array constant in `src/post-processing/auto-exposure-pass.ts` to alter the downsampling sequence.
2. Ensure that the corresponding `PostTargets` configuration supports the new number of light targets if necessary.

### Adjusting Eye Adaptation Speed
1. Modify the `look.speed` value passed into the `render` method, which controls the rate of change in `AutoExposurePass.part`.
2. If the adaptation logic needs to change fundamentally, modify the shader referenced by `ShaderSources.frag.light_adapt` in `src/shaders/shader-sources.ts`.

## Contracts & pitfalls
- The `render` method returns `null` if `RenderTarget.supportsFloatColor(gl)` is false, meaning downstream consumers must handle this possibility.
- The `shrink` and `adapt` programs are lazily initialized upon first use; ensure `dispose()` is called if the pass is no longer needed to release GPU resources.
- The `AutoExposurePass.part` calculation relies on `time` and `eye.at` being correctly maintained across frames to ensure smooth adaptation.

## Configuration
No configuration.
