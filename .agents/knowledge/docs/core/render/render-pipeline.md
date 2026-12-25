# RenderPipeline (`src/core/render/render-pipeline.ts`)

This file manages the entire forward rendering pipeline, handling the sequence from shadow map generation through scene rendering, post-processing effects, and final tone-mapped output to the canvas.

## Look here to
- How to configure the rendering quality presets using `RenderPipelineSettings.applyQuality`.
- Where to hook custom rendering passes into the main rendering sequence using `addPass`.
- How to initialize the pipeline with a specific `Scene` object via `initialize`.
- How to trigger a full frame draw, including texture camera rendering and UI overlay, using `draw`.
- Where to modify the rendering sequence to include or exclude effects like `UnderwaterEffect` or `SunRaysEffect`.
- How to change the rendering resolution dynamically based on performance metrics (`adjustResolution`).

## Not here
- The definition of individual rendering passes or effects; these are implemented in separate modules (e.g., `[sprites/shadows-2d/shadows-2d-pass.ts](/sprites/shadows-2d/shadows-2d-pass.md)`).
- The structure of the scene objects themselves; this pipeline operates on the `Scene` object passed to `initialize`.
- The specific logic for shadow map calculation, which is handled by `[./shadows/shadow-planner.ts](/src/core/render/shadows.md)` and `[./shadows/shadow-atlas-pass.ts](/src/core/render/shadow-atlas-pass.md)`.

## How it works
### Frame Rendering Flow
1. The `draw()` method is called, triggering setup: `EngineQuality.current` is set, and `applySettings()` is called.
2. `adjustResolution(now)` is run to potentially modify `_dynamicFactor`.
3. Reflection probes are updated via `updateProbes(main, ...)`, which calls `drawScene` for each probe view.
4. Texture cameras are iterated over: `textureCameras(main)` finds active cameras, and `renderView` is called for each to render to a specific `RenderTarget`.
5. The main camera view is rendered via `renderView(main, CANVAS_VIEW, ..., null)` to the screen buffer.
6. `updateProbes` is called again to finalize probe captures.
7. `ui.render()` is called to draw the overlay using the final frame data.

### Single View Rendering Flow (`renderView`)
1. `ensureView(key, width, height)` retrieves or creates the necessary `ViewTargets` for the view key.
2. `drawScene(camera, view, ...)` executes:
    a. Frame data is built using `FrameDataBuilder.build()`.
    b. Shadow maps are drawn via `drawShadows(frame, camera)`.
    c. Geometry is rendered using `_geometryPass.execute()`.
    d. Custom passes are executed sequentially via `for (const pass of this._passes) pass.execute(this.scene, ctx)`.
    e. The resulting scene target is passed to post-processing.
3. Post-effects are applied sequentially: Effects are filtered (e.g., `_underwater` is prepended if applicable) and rendered using `effect.render()`, ping-ponging between `view.post[0]` and `view.post[1]`.
4. Finally, `copyTo(output, source, target)` writes the final color and depth from the last post-effect target (`source`) to the final output (`output` or canvas).

### Reflection Probe Update Flow (`updateProbes`)
1. If `EngineQuality.reflections` is not `ReflectionQuality.Probes`, this flow exits.
2. `_probes.step()` is called, which iterates over necessary views.
3. For each view, `ensureView(PROBE_VIEW, ...)` creates a dedicated target.
4. `renderView` is called for the probe view, but the result is captured into the probe's target, and the probe's shadow drawing logic is used.

## Changing it
### Adjusting Frame Rate Budget for Dynamic Resolution
1. Modify the target frame rate calculation within `adjustResolution(now)` to change the `budget` calculation (e.g., change `1000 / Math.max(1, this.settings.targetFrameRate.value)`).
2. Adjust the sensitivity thresholds (e.g., change `1.1` or `0.8`) in `adjustResolution` to make the resolution scaling more aggressive or conservative.
3. Ensure `this.settings.targetFrameRate` is correctly set in `RenderPipelineSettings` if the change affects the desired frame rate.

### Adding a New Post-Processing Effect
1. Instantiate the new effect (e.g., `new MyNewEffect()`) and add it to `this.effects` array in the `RenderPipeline` constructor or initialization logic.
2. If the effect should run conditionally (like `_underwater`), modify the conditional logic inside `renderView` to check for the new condition.
3. Ensure the new effect implements `IRenderPass` and has its necessary GPU resources initialized when `setGlRenderingContext` is called.

## Contracts & pitfalls
- The `_views` map relies on `CANVAS_VIEW` and `PROBE_VIEW` constants for correct target identification; changing these requires updating all related logic.
- `drawScene` assumes that if `probe` is null, the `_shadows2D` pass should run, and if `probe` is present, it should not.
- `copyTo` relies on `this.settings.toneMapping`, `this.settings.exposure`, etc., being correctly set on `RenderPipelineSettings` before `draw()` is called, as these values are passed directly to the fullscreen shader uniforms.
- `resize()` must be called whenever the viewport size changes, as it manually resizes all associated `RenderTarget`s and passes.

## Configuration
No configuration.
