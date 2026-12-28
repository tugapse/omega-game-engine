# FinalPass (`src/post-processing/final-pass.ts`)

This file orchestrates the final rendering pipeline, applying effects like bloom, color grading, tone mapping, and anti-aliasing to the scene's rendered output.

## Look here to
- How to modify the sequence of effects applied in `render()`?
- Where is the logic for applying FXAA smoothing located?
- How to customize the inputs for `drawComposite` (e.g., bloom or exposure)?
- What are the required structures for `ToneSettings` and `PostLook`?
- How to ensure resources are cleaned up when the `FinalPass` instance is destroyed?

## Not here
- The definition of `PostLook` or `ToneSettings`: these are interfaces used as input to `FinalPass`.
- The implementation details of individual passes like `BloomPass` or `DepthOfFieldPass`: these are instantiated members.
- The definition of `WebGLTexture`: this is a native WebGL type.

## How it works
### Rendering the final frame
1. `render(frame: FinalFrame)` is called, taking the scene state `frame`.
2. It determines the base color by checking if `look.depthOfField.intensity > 0` and `quality >= PostQuality.Light`. If true, `this.focus.render()` is called; otherwise, `frame.color` is used.
3. It calculates `drawn` by conditionally rendering bloom (`this.bloom.render()`) and exposure (`this.exposure.render()`) based on `look` intensities and quality.
4. It checks if `frame.antiAliasing` is `AntiAliasing.Fxaa`.
5. If `finished` (the result of `targets.picture('finished', ...)`), it binds the output and proceeds to draw the composite.
6. If `finished` is true, it initializes or retrieves `this.fxaa`, binds the necessary textures (`finished.colorTexture` and `frame.depth`), sets uniforms, and calls `fxaa.draw()`.
7. Finally, it cleans up bound textures in the WebGL context.

### Drawing the composite pass
1. `drawComposite()` is called, using `this.composite` (initialized on first use) to draw the final image.
2. It binds the base color texture (`u_color`) and depth texture (`u_depth`).
3. It conditionally binds the bloom texture (`u_bloom`).
4. It sets uniforms for tone mapping, exposure, saturation, contrast, color balance, and vignette based on `frame` and `look`.
5. It calls `this.setGrain()` and `this.setTables()` to inject grain and color table data.
6. `program.draw()` executes the final composite shader.

## Changing it
### Adjusting the rendering order
1. Modify the conditional logic within `render()` to change which passes run first (e.g., swapping the order of bloom and exposure rendering).
2. If a new pass needs to be inserted, instantiate it in the `constructor` and integrate its rendering call into the sequence within `render()`.

### Modifying the composite shader inputs
1. Update the uniform setting logic inside `drawComposite()` to pass new data derived from `frame` or `look`.
2. If a new shader uniform is required, ensure the corresponding shader source in `ShaderSources` is updated, and the `FullscreenProgram` is initialized correctly.

## Contracts & pitfalls
- The `render` method assumes `frame.color` is in linear light before any post-processing effects are applied.
- The `drawComposite` method relies on `PostLook` containing valid `ColorBalance` data structures for temperature, tint, etc., or the output will be incorrect.
- The FXAA path requires `frame.depth` to be available and correctly bound to texture unit 1.
- The `dispose()` method must be called to release WebGL resources held by `composite` and `fxaa`.

## Configuration
No configuration.
