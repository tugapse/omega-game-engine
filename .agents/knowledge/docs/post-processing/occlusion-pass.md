# OcclusionPass (`src/post-processing/occlusion-pass.ts`)

This class manages the rendering pipeline for occlusion effects, specifically calculating contact shadows and depth-based shading across the rendered scene.

## Look here to
- How do I change the sampling density for occlusion calculations (POINTS constant)?
- Where do I modify the parameters passed to the `shade` and `grow` shaders?
- How is the initial depth texture generated and used in the `render` method?
- What controls the quality level used during the occlusion pass?
- How can I dispose of the associated rendering programs?

## Not here
- The definition of `PostQuality` levels: see [core/render/engine-quality.md](/core/render/engine-quality.md).
- The structure of the `RenderTarget` or `PostTargets`: see [core/render/render-target.md](/core/render/render-target.md) and [./post-targets.md](/post-processing/post-targets.md).
- The specific shader logic for depth reading or shading: see [shaders/shader-sources.ts](/shaders/shader-sources.ts).

## How it works
### Initializing Programs
1. The `OcclusionPass` constructor initializes the class with a `WebGL2RenderingContext`.
2. The `render` method initializes the internal `programs` map (if null) by creating `FullscreenProgram` instances for 'half', 'shade', 'blur', and 'grow' using shaders from `ShaderSources`.

### Depth Pre-Pass (Half Depth)
1. The `render` method checks if the `RenderTarget` supports float color. If not, it returns early.
2. `target.resolve(false)` is called.
3. The inverse of the camera's projection matrix is calculated and stored in `this.fromClip`.
4. A small depth texture (`depth`) is created using `targets.smallDepth`.
5. The 'half' program is used to draw to the depth texture, enabling `gl.DEPTH_TEST` and setting `gl.depthFunc(gl.ALWAYS)`.

### Shading Pass
1. The 'shade' program is used to read the depth texture and render to the first output target (`one`).
2. Uniforms are set based on `look` intensity, camera projection, camera type, and fog settings.
3. `programs.shade.draw()` executes the shading calculation.

### Blur Pass
1. The 'blur' program is used to blur the results from the two output targets (`one` and `two`).
2. Two passes are executed: one blurring from `one` to `two` (axis 1, 0) and one from `two` to `one` (axis 0, 1).

### Growth Pass (Final Output)
1. The 'grow' program is used to read the depth texture and the shaded texture (`one`).
2. Blending is enabled (`gl.BLEND`) with `gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE`.
3. `programs.grow.draw()` executes the final growth calculation.
4. Blending is disabled, and the target is bound for final output.

## Changing it
### Adjusting Occlusion Quality
1. Modify the `POINTS` constant in `src/post-processing/occlusion-pass.ts` to change the number of points sampled (e.g., changing `POINTS.full` or `POINTS.light`).
2. If changing the logic requires new shader inputs, update the relevant uniform setting in the `render` method.

### Modifying Shading Parameters
1. To change how the look parameters affect shading, modify the uniform setting calls within the `render` method, specifically those calling `programs.shade.uniform(...)`.
2. If the shading logic itself needs alteration, modify the corresponding fragment shader in `ShaderSources.frag.occlusion`.

## Contracts & pitfalls
- The `render` method requires `RenderTarget.supportsFloatColor(gl)` to be true; otherwise, the pass exits immediately.
- The `render` method relies on `targets.smallDepth` to provide a depth texture (`depth`) before the shading pass begins.
- The 'shade' pass expects the input depth texture to be correctly populated by the 'half' pass.
- The 'grow' pass relies on the specific blending configuration (`gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE`) being correct for the final accumulation.
- The `dispose` method must be called to clean up all created `FullscreenProgram` instances.

## Configuration
No configuration.
