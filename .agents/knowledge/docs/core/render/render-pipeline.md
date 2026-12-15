# RenderPipeline (`src/core/render/render-pipeline.ts`)

This file manages the entire forward rendering pipeline, handling shadow map generation, scene rendering into off-screen targets, applying post-processing effects, and finally copying the result to the canvas.

## Look here to
- How to change the rendering quality presets (e.g., low vs. high detail).
- Where to hook custom rendering passes after the main geometry is drawn.
- How to adjust the dynamic resolution scaling based on frame time.
- How to modify the tone mapping or exposure settings for the final output.
- How to initialize the pipeline with a specific `Scene` object.

## Not here
- The definition of individual rendering passes: see [core/render/render-pass.interface.md](/core/render/render-pass.interface.md) for `IRenderPass`.
- The specific implementation of shadow map generation: see [core/render/shadows.md](/core/render/shadows.md) for `planShadows`.
- The definition of scene objects and their transformations: see [../../entities.md](/../../entities.md) for `Scene` and `Camera`.
- The logic for determining the suggested quality based on browser/device: see [core/render/render-pipeline.ts](/core/render/render-pipeline.ts) for `suggestedQuality`.

## How it works
### Initializing the Pipeline
1. Call `RenderPipeline.instanciate()` to get a new instance.
2. Call `setGlRenderingContext(gl)` to initialize GPU resources (`CameraUBO`, `LightsUBO`, `ShadowAtlasPass`, `GeometryPass`, `FullscreenProgram`).
3. Call `initialize(scene)` to set the scene context.
4. Optionally, call `addPass(pass)` to register custom rendering passes.

### Drawing a Frame
1. Call `draw()`:
    a. Calculate current time and apply settings via `applySettings()` and `adjustResolution()`.
    b. Iterate over `textureCameras(main)`: For each camera, render the view into its dedicated texture target using `renderView()`.
    c. Render the main camera view into the canvas target using `renderView()`.

### Rendering a Single View (`renderView`)
1. Ensure the view targets exist or create them using `ensureView(key, width, height)`.
2. Update entity matrices for all objects in the scene.
3. Build frame data using `buildFrameData()`.
4. Generate shadow data using `planShadows()` and render the shadow atlas using `_shadowmapPass.render()`.
5. Update UBOs (`ubo.update()`, `lightsUbo!.update()`).
6. Render geometry using `_geometryPass.execute(this.scene, ctx)` into the scene target.
7. Execute registered passes: Loop through `this._passes` and call `pass.execute(this.scene, ctx)`.
8. Apply post effects: If effects exist, loop through enabled effects, ping-ponging between targets using `postTarget()` and calling `effect.render()`.
9. Copy final result: Call `copyTo(output, source, target)` to write the final color/depth to the specified output (canvas or texture).

### Dynamic Resolution Adjustment (`adjustResolution`)
1. Record the current frame time (`dt`).
2. If dynamic resolution is active and `dt` is within a valid window (not a hidden tab), push `dt` to `_frameTimes`.
3. If enough frames have been recorded and a second has passed since the last adjustment, calculate the average frame time.
4. Compare average time against the budget derived from `settings.targetFrameRate`.
5. Adjust `_dynamicFactor` (down by 0.1 or up by 0.05) based on whether the average time exceeds 110% or falls below 80% of the budget.

## Changing it
### Changing Rendering Quality Presets
1. Modify the `qualityPreset(quality)` function (external dependency, but affects this logic) to define new presets.
2. In `RenderPipelineSettings.applyQuality(quality)`, ensure the returned `TerrainQuality` structure matches what `Scene.applyQuality` expects.
3. If you change how `EngineQuality.pick` resolves settings, update the logic in `applyPipelineQuality` within `RenderPipelineSettings`.

### Adding a Custom Rendering Pass
1. Implement a class conforming to `IRenderPass` (from [core/render/render-pass.interface.md](/core/render/render-pass.interface.md)).
2. Ensure your pass initializes correctly when `this._gl` is set (check `pass.initialize(this._gl)`).
3. In the main pipeline flow, call `pipeline.addPass(myPass)` after `setGlRenderingContext()` is called.
4. If the pass requires specific pipeline settings (like shadow map size), ensure it reads from `pipeline.settings` or receives them via the `RenderContext`.

### Modifying Tone Mapping or Exposure
1. Change the desired behavior in `RenderPipelineSettings` by altering the `ToneMapping` enum or the default values of `exposure`, `saturation`, or `contrast` NumberRanges.
2. If you change the required uniform names or types, update the `copyTo()` method to reflect the new calls to `copy.uniform(...)`.

## Contracts & pitfalls
- `RenderPipelineSettings` must be correctly serialized/deserialized via `toJsonObject()` and `fromJson()` to persist quality settings.
- The `_views` map relies on `CANVAS_VIEW` being the correct key for the main screen output.
- `renderView` assumes that if `output` is null, the host framebuffer is ready for drawing, and it handles binding the default framebuffer (`gl.bindFramebuffer(gl.FRAMEBUFFER, null)`).
- The `copyTo` method relies on the `FullscreenProgram` having uniforms named `u_toneMapping`, `u_exposure`, `u_saturation`, and `u_contrast`.
- `applySettings()` must be called after `setGlRenderingContext` and after loading settings from JSON to ensure GPU resources reflect the current state.

## Configuration
No configuration.
