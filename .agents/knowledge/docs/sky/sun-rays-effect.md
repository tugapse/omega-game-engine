# SunRaysEffect (`src/sky/sun-rays-effect.ts`)

This file implements the `SunRaysEffect`, a post-processing effect that draws sun rays emanating from the sun, smearing the bright sky around it.

## Look here to
- How to determine if the sun is visible and calculating the ray strength (`find` method).
- Where to find the screen coordinates of the sun given a direction vector (`onScreen` static method).
- How to configure the effect's rendering pipeline, specifically the `gather` program and small render targets.
- What parameters control the visual extent of the rays (e.g., `OUTSIDE` constant).

## Not here
- The definition of the `SunRays` interface structure itself (it is used here).
- The internal implementation details of `FullscreenProgram` or `RenderTarget` ([core/render/fullscreen-program.md](/core/render/fullscreen-program.md), [core/render/render-target.md](/core/render/render-target.md)).
- The specific shader code used for ray addition (referenced via `ShaderSources.frag.sun_rays_add`).

## How it works
### Initializing the Effect State
1. The `SunRaysEffect` instance is initialized, setting up internal state variables like `gather` (a `FullscreenProgram`) and `small` (an array of `RenderTarget`s).
2. The `find` method is called, which checks if `rays` exist and have positive strength.
3. If valid, `onScreen` is called to project the sun's direction onto screen coordinates (`at`).
4. `this.seen` is calculated based on the projected screen position (`out`) and the sun's vertical position (`up`), determining if the effect should be active.

### Rendering the Sun Rays
1. The `render` method checks for the existence of `ctx.source` and `this.rays`.
2. The required `RenderTarget`s (`this.small[0]` and `this.small[1]`) are ensured to be correctly sized based on `SMALLER`.
3. A `FullscreenProgram` (`this.gather`) is initialized if null.
4. The program is used, and uniforms like `u_sunAt` are set using the calculated `this.at` and screen aspect ratio.
5. The effect iterates twice (for `i` in `[0, 1]`):
    a. `this.small[i]` is bound.
    b. Textures (`u_depth` and `u_screenTexture`) are bound, using the main source texture for the first iteration (`i=0`) and the first small target for the second (`i=1`).
    c. The `u_bright` uniform is set based on the sun's light color and the iteration index.
    d. `program.draw()` is called.
6. Finally, `super.render(ctx)` is called to complete the post-effect chain.

### Setting Final Uniforms
1. The `setUniforms` method is called during rendering.
2. It retrieves the camera from `ctx.frame` and calculates `much` based on `strength` and `this.seen`.
3. Textures are bound: `u_depth` and `u_sunRays` (from `this.small[1].colorTexture`).
4. Uniforms `u_sunLight` and `u_range` are set using the sun's light, calculated multiplier, and camera planes.

## Changing it
### Adjusting Ray Visibility Threshold
1. Modify the `OUTSIDE` constant to change how far from the sun's center the rays extend on screen.
2. If the visibility calculation needs to change, update the logic within the `find` method, specifically how `this.seen` is derived from `out` and `up`.
3. Ensure the `SunRays` interface provides the necessary `towards` vector for `find` to operate.

### Changing the Ray Rendering Pass
1. Modify the `render` method to change which textures are used in the loop (e.g., changing which target is bound to `u_screenTexture`).
2. If the ray calculation needs to use a different shader, update the initialization of `this.gather` to point to a different `ShaderSources.frag` URI.
3. If the ray strength calculation needs to be dynamic, modify how `u_bright` is calculated inside the loop.

## Contracts & pitfalls
- The `find` method relies on `SunRays.strength` being positive; if it is zero or null, the effect is skipped.
- The `onScreen` static method assumes the camera matrices (`viewMatrix`, `projectionMatrix`) are correctly set on the `Camera` object.
- The `render` method assumes `ctx.depth` is available or that `null` is an acceptable fallback for `u_depth`.
- The `setUniforms` method relies on `this.rays` being non-null when called, which should be guaranteed by the preceding `find` call.

## Configuration
No configuration.
