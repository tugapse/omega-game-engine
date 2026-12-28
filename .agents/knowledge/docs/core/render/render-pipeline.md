# RenderPipeline (`src/core/render/render-pipeline.ts`)

This file manages the entire forward rendering pipeline, orchestrating shadow map generation, scene rendering into off-screen targets, applying post-processing effects, and finally copying the result to the canvas.

## Look here to
- How do I change the sequence of post-processing effects applied to a frame?
- Where do I configure shadow map resolution and filtering for the scene?
- How is the dynamic resolution factor calculated based on frame timing?
- What must I know about the `ViewTargets` structure when adding custom rendering passes?
- How do I initialize the pipeline with a specific `Scene` object?
- Where is the logic to determine if the device is mobile for quality suggestions?

## Not here
- The definition of individual rendering passes: see [IRenderPass](/core/render/render-pass.interface.md).
- The specific implementation of shadow atlas generation: see [ShadowAtlasPass](/core/render/pass.md).
- The logic for calculating camera matrices: see [Camera](/entities.md).
- The structure of scene objects and their transforms: see [Scene](/entities.md).

## How it works
### Frame Rendering Flow
1. The `draw()` method starts by applying current `settings` and calling `adjustResolution()`.
2. It iterates over all `textureCameras()` to render individual views into texture targets using `renderView()`.
3. `renderView()` first calls `drawScene()` to render shadows and geometry into the view's scene target.
4. If reflection quality is high enough, `updateProbes()` runs, calling `drawScene()` for each probe view.
5. After scene rendering, post-effects are applied sequentially in `renderView()` by ping-ponging between targets, starting with the `_underwater` effect if applicable.
6. Finally, `finish()` determines if the `_final` pass should run, and `copyTo()` writes the final result to the canvas or a specified output target.

### Reflection Probe Update Flow
1. `updateProbes()` checks if `EngineQuality.reflections` is high enough.
2. It uses `_probes.step()` to determine which probes need updating.
3. For each probe, it creates a view using `ensureView(PROBE_VIEW, ...)` and calls `drawScene()` to render the scene from the probe's perspective.

### Dynamic Resolution Adjustment Flow
1. `adjustResolution()` is called in `draw()`.
2. It calculates the time difference (`dt`) since the last frame, ignoring gaps over 250ms.
3. If enough frames are collected and the time since the last adjustment is over 1000ms, it compares the average frame time against the budget derived from `settings.targetFrameRate`.
4. The `_dynamicFactor` is adjusted by -0.1 or +0.05 based on whether the average time exceeds or falls below the target budget.

## Changing it
### Adjusting Post-Processing Order
1. Modify the `effects` array initialization within `RenderPipeline` constructor, or modify the logic inside `renderView()` where `effects.unshift()` is called for `_underwater` or `_sunRays`.
2. Ensure any new effect implements `IRenderPass` or `PostEffect` correctly.

### Modifying Shadow Map Configuration
1. Change values in `RenderPipelineSettings` (e.g., `shadowDistance`, `shadowMapSize`, `maxSpotShadows`).
2. Call `applySettings()` after modifying settings to ensure `_shadowmapPass` reflects the changes.

### Implementing a New Render Pass
1. Create a new class implementing `IRenderPass`.
2. Instantiate it and add it via `pipeline.addPass(newMyPass())` in the application logic.
3. Ensure the pass is initialized with `_gl` context if necessary.

## Contracts & pitfalls
- `RenderPipelineSettings` must be serialized/deserialized correctly via `toJsonObject()`/`fromJson()` to preserve quality settings across sessions.
- The `_views` map relies on `colorFormat()` and `RenderTarget.samplesFor()` to correctly identify when a view needs to be recreated (disposeView).
- The `draw()` method assumes `Camera.mainCamera` is set correctly before rendering views.
- `_shadowmapPass` and `_geometryPass` must be initialized via `setGlRenderingContext()` before `draw()` is called.
- When using `_reflectionProbes`, the `drawScene` logic must handle the `probe` parameter correctly to avoid rendering probe reflections of other probes.

## Configuration
No configuration.
