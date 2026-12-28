# ProbeRenderer (`src/reflections/probe-renderer.ts`)

This class manages the process of rendering scene photographs into reflection probes, handling the multi-step cubemap generation process for each probe.

## Look here to
- determine which `ReflectionProbe` instances are active within a given `Scene`
- understand the sequence of steps required to capture and process a single probe's cubemap
- find out how the rendering resolution (`size`) for a probe is calculated
- see how the `ProbeRenderer` is initialized with a WebGL2 context
- check the conditions under which a probe's update is skipped (`ownShadows`)

## Not here
- The definition of a `ReflectionProbe` itself: see [reflections/probe-renderer.md] (Note: This is the current file, but refers to the type).
- The specific implementation of the camera aiming logic: see [./face-camera.md] (implied by `FaceCamera`).
- The details of the `CubeFilter` rendering: see [./cube-filter.md] (implied by `CubeFilter`).
- The structure of the scene objects: see [entities/scene.md].

## How it works
### Initializing the Renderer
1. Call `setGl(gl)` to initialize the renderer with a `WebGL2RenderingContext`. This calls `dispose()` first.

### Stepping the Rendering Process
1. Call `step(scene, probes, now, planes, draw)` to advance the rendering state.
2. `this.schedule.frame()` is called to advance the internal schedule.
3. If `this.steps` is empty, `this.schedule.next()` is called to find the next due `probe`.
4. If a `probe` is found, `this.begin()` is called to set up the rendering pipeline for that probe.
5. The next step in the pipeline is executed via `this.steps.shift()?.()`.
6. After the step, if any probe still lacks a `cube` cubemap, `LoadingWork.goesOn()` is called.

### Beginning a Probe Capture (`begin`)
1. `this.schedule.begin(probe, now)` is called to start the probe's specific scheduling.
2. The rendering `size` is determined based on `probe.resolution` (clamped between 64 and 512).
3. `CubeFilter` and `FaceCamera` instances are initialized or retrieved.
4. `sharp` and `cube` `CubeTarget`s are created or reused using `ProbeRenderer.sized()`.
5. A loop runs `FACE_COUNT` times, pushing a step onto `this.steps` to render one face: `camera.aim()`, then `draw(camera, size, ownShadows)`, followed by `sharp.copyFace()`.
6. A step is pushed to average the sharp faces: `sharp.average()`.
7. A loop runs `LEVELS` times, pushing a step to render a mip level: `this.plain(gl, () => filter.draw(sharp, cube, level))`.
8. A final step is pushed to update the probe's state: swapping `this.spare` to `probe.cube` and updating `probe.eye`.

## Changing it
### Adjusting Probe Resolution Logic
1. Modify the calculation within `begin()`: `const size = Math.min(512, Math.max(64, 2 ** Math.round(Math.log2(probe.resolution || 128))));` to change the resolution clamping or base calculation.
2. Ensure that any dependent systems relying on `probe.resolution` are updated if the default value of 128 is changed.

### Changing the Number of Mip Levels
1. Modify the constant `LEVELS` at the top of the file to change the maximum mipmap count.
2. Update the loop boundary in `begin()`: `for (let level = 0; level < LEVELS; level++)`.

## Contracts & pitfalls
- The `step` method relies on the `draw` function provided to correctly render the scene geometry relative to the camera frustum.
- The `CubeTarget` resizing logic in `sized` assumes that if `had.size` does not match the requested `size`, disposal and recreation are necessary.
- The final state update in `begin()` assumes `probe.parent` exists when the final step runs; if it is null, the probe state is not updated.
- The `plain` method temporarily disables blending, culling, and depth testing; any rendering logic relying on these states must be aware of this temporary disabling.

## Configuration
No configuration.
