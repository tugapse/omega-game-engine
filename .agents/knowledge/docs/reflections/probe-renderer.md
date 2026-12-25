# ProbeRenderer (`src/reflections/probe-renderer.ts`)

This file manages the process of rendering reflection probes by taking sequential photographs of a scene from various viewpoints and levels to construct cubemaps.

## Look here to
- Determine which `ReflectionProbe` instances in a `Scene` are currently active and need rendering.
- Understand the flow for taking the next scheduled photograph step for a probe.
- Find out how the cubemaps (`CubeTarget`) are sized based on a probe's resolution.
- See how the rendering context (`WebGL2RenderingContext`) is initialized and managed for probe rendering.

## Not here
- The definition of a `ReflectionProbe` or its properties (e.g., `resolution`, `range`). (See `./reflection-probe.md`)
- The specific logic for rendering a single view, including shadow handling. (See `DrawScene` type definition)
- The implementation details of `CubeFilter` or `FaceCamera`. (See `./cube-filter.md` or `./face-camera.md`)

## How it works
### Initializing and Finding Probes
1. Call `ProbeRenderer.of(scene)` to iterate through `scene.objects` and collect all active `ReflectionProbe` instances.

### Stepping the Rendering Process
1. Call `ProbeRenderer.step(scene, probes, now, planes, draw)`:
    a. `this.schedule.frame()` is called to advance the probe scheduling.
    b. If `this.steps` is empty, `this.schedule.next()` is called to find the next due `probe`.
    c. If a `probe` is found, `this.begin(gl, probe, now, draw)` is executed to set up the rendering steps.
    d. The next pending step is executed via `this.steps.shift()?.()`.
    e. The function returns `true` if a step was executed.

### Setting up a Single Probe Render (`this.begin`)
1. `this.schedule.begin(probe, now)` is called to start the probe's specific scheduling.
2. The required `size` for the cubemaps is calculated based on `probe.resolution`.
3. `CubeFilter` and `FaceCamera` instances are initialized or retrieved.
4. `sharp` and `cube` `CubeTarget`s are created/retrieved using `ProbeRenderer.sized()`.
5. A sequence of steps is pushed into `this.steps`:
    a. For each face (0 to `FACE_COUNT - 1`): A step is added to render the scene using `draw(camera, size, ownShadows)` and copy the result to `sharp.copyFace(face, drawn)`.
    b. A step is added to average the sharp faces: `sharp.average()`.
    c. For each level (0 to `LEVELS - 1`): A step is added to draw the filtered result using `this.plain(gl, () => filter.draw(sharp, cube, level))`.
    d. A final step is added to update the probe's state: `this.spare` becomes `probe.cube`, and `probe.cube` is updated to `cube`.

## Changing it
### Adjusting Probe Resolution Sizing
1. Modify the calculation within `this.begin` where `size` is determined: `const size = Math.min(512, Math.max(64, 2 ** Math.round(Math.log2(probe.resolution || 128))));`.
2. If the logic needs to change how `probe.resolution` is handled, ensure the fallback `128` is appropriate.

### Changing the Number of Cubemap Levels
1. Modify the constant `LEVELS` at the top of the file to change the number of mipmap levels generated for the cubemap.
2. This requires updating the loop bound in `this.begin`: `for (let level = 0; level < LEVELS; level++)`.

## Contracts & pitfalls
- The `step` method relies on `this.gl` being set via `setGl()` before any rendering occurs; otherwise, it returns `false`.
- The `this.steps` array manages the sequential execution of rendering tasks; steps must be pushed in the correct order (sharp faces -> averaging -> levels -> final update).
- `CubeTarget.sized` handles recycling existing targets if the requested `size` matches, preventing unnecessary GPU resource churn.
- The `plain` method temporarily disables specific OpenGL states (`gl.BLEND`, `gl.CULL_FACE`, `gl.DEPTH_TEST`) during drawing, which must be re-enabled immediately after.

## Configuration
No configuration.
