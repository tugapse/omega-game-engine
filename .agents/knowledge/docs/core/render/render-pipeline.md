# RenderPipeline (`core/render/render-pipeline.ts`)

This file manages the entire forward rendering process, orchestrating shadow map generation, scene rendering into off-screen targets, applying post-processing effects, and finally tone-mapping the result to the canvas.

## Look here to
- How to change the rendering quality presets (e.g., setting `RenderQuality.Low` vs `RenderQuality.High`).
- Where to modify the parameters like `shadowDistance`, `toneMapping`, or `exposure` for a specific render view.
- How to inject custom rendering passes (`IRenderPass`) into the rendering sequence after the main scene geometry is drawn.
- How to trigger dynamic resolution adjustments based on frame timing.
- Where to find the logic for suggesting a quality preset based on the detected WebGL context (`suggestedQuality`).

## Not here
- The definition of individual rendering passes: these are implemented in classes implementing `IRenderPass` (e.g., `GeometryPass`, `ShadowAtlasPass`).
- The definition of scene entities or cameras: these are imported from `../../entities`.
- The specific shader code: this is located in `../../shaders/shader-sources.ts`.

## How it works
### Initializing the Pipeline
1. `RenderPipeline.instanciate()` creates a new pipeline instance.
2. `setGlRenderingContext(gl)` initializes GL resources (`_gl`, `ubo`, `lightsUbo`, `_shadowmapPass`, `_geometryPass`, `_copy`) and calls `applySettings()`.
3. `initialize(scene)` sets the scene object for the pipeline.
4. `addPass(pass)` registers custom rendering passes into the `_passes` array.

### Drawing a Frame (`draw`)
1. The pipeline checks for the scene, GL context, and main camera.
2. `EngineQuality.current` is set to `this.settings`, and `applySettings()` is called.
3. `adjustResolution(now)` calculates the `_dynamicFactor` if dynamic resolution is enabled.
4. The pipeline iterates over `textureCameras(main)`:
    a. For each camera, it retrieves or creates a `ViewTargets` set via `ensureView()`.
    b. It calculates shadows using `planShadows()`, then calls `_shadowmapPass.render()`.
    c. It updates UBOs (`this.ubo.update`, `this.lightsUbo!.update`).
    d. The scene is rendered into the view's scene target using `_geometryPass.execute()`.
    e. Custom passes (`this._passes`) are executed sequentially.
    f. Post effects are applied via a ping-pong loop using `this.postTarget()` and `effect.render()`.
    g. The final result is copied to the output target (or canvas) via `copyTo()`.
5. Finally, the main camera view is rendered to the canvas using `renderView(main, CANVAS_VIEW, ...)`.

### Adjusting Resolution (`adjustResolution`)
1. The time difference (`dt`) since `_lastFrame` is calculated.
2. If dynamic resolution is active and `dt` is within a valid range (not too short, not too long), `dt` is recorded in `_frameTimes`.
3. If enough time has passed since `_lastAdjust` (1000ms) and enough samples are collected, the average frame time is computed.
4. If the average time exceeds the budget by 10% (`budget * 1.1`), `_dynamicFactor` decreases by 0.1 (down to 0.5).
5. If the average time is below the budget by 20% (`budget * 0.8`), `_dynamicFactor` increases by 0.05 (up to 1.0).

## Changing it
### Adjusting Shadow Rendering Parameters
1. Modify the `shadowDistance` or `shadowMapSize` within `RenderPipelineSettings`.
2. If you want to change how these settings are applied during rendering, modify `applySettings()` or the logic within `renderView` where `planShadows` is called.
3. If you want to change the default values, modify the `NumberRange` initialization in `RenderPipelineSettings`.

### Implementing a New Post-Processing Effect
1. Create a new class implementing `PostEffect` (or `RetroEffect` if it fits the pattern).
2. Instantiate the new effect and add it to `this.effects` in `RenderPipeline`.
3. Ensure the effect handles its own state management and disposal correctly.

### Changing Frame Rendering Order
1. To insert a new rendering step after geometry but before post-effects, call `addPass(newPass)` during pipeline initialization.
2. To change the order of existing passes, modify the order of elements in `this._passes` before calling `draw()`.

## Contracts & pitfalls
- `RenderPipelineSettings` must be correctly serialized/deserialized via `toJsonObject`/`fromJson` if persistence is required.
- `_gl` must be set via `setGlRenderingContext` before `draw()` is called, otherwise rendering will fail.
- `_shadowmapPass` and `_geometryPass` must be initialized with the GL context before use.
- The `copyTo` method assumes that if `output` is null, the host framebuffer is ready to receive the final output.
- `currentRenderScale` combines `settings.renderScale.value` and `_dynamicFactor`, so changes to either affect the final drawn size.

## Configuration
No configuration.
