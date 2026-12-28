# SkyReflection (`src/reflections/sky-reflection.ts`)

This class manages the capture, filtering, and updating of a cubemap representing the scene's sky reflection, providing a texture and light data for rendering surfaces.

## Look here to
- How to trigger a new sky capture when the scene sky changes or the interval passes
- Where to set the WebGL2RenderingContext for this reflection system
- How to advance the cubemap to the next level of roughness or complete a capture step
- What to do when disposing of the `SkyReflection` instance
- How to check if a new capture needs to start based on `SkyState`

## Not here
- The definition of the sky's light properties: handled by `SkyLight` ([./sky-light.md]).
- The specific rendering logic for a single face: handled by `SkyCapture` ([./sky-capture.md]).
- The structure of the scene's sky renderer: provided by `RendererBehaviour` ([behaviours/renderer/renderer-behaviour.md]).
- The mechanism for managing loading progress: handled by `LoadingWork` ([core/loading/loading-work.md]).

## How it works
### Initializing and Updating Reflection
1. The system checks if `this.gl` is set; if not, it returns 0.
2. If `this.steps` is empty, it calls `this.begin(SkyState.ready(sky), background, now)` to start the first capture sequence.
3. It splices the next available step(s) from `this.steps`.
4. If steps exist, it executes them within `this.withPlainState` using the provided `gl`.
5. If `this.steps` still contains items, `LoadingWork.goesOn()` is called.
6. `this.skyLight?.update(now)` is called to update the sky light data.
7. `this.bind(gl)` is called to make the current reflection texture available on the GPU.

### Planning a New Capture
1. `this.begin` checks if a `shown` cubemap exists and if the time difference (`now - this.started`) is less than `INTERVAL`. If so, it returns immediately.
2. It creates a new `SkyState` using `SkyState.of(sky, background)`.
3. If `SkyState.same(this.state, state)` is false, the state is updated, `this.started` is set to `now`, and the capture process begins.
4. The system obtains or creates necessary components (`capture`, `filter`, `sharp`, `next`) via `this.parts(this.gl!)`.
5. A sequence of steps is pushed to `this.steps`:
    a. For each face, a step is pushed to call `capture.draw(sharp, face, sky, color)` to render the scene onto the sharp target.
    b. A step is pushed to average the sharp target and filter it into the `next` target.
    c. If `sky` is present, a step is pushed to capture the sky light using `this.skyLight?.capture(sharp)`.
    d. For levels 1 through `LEVELS - 1`, a step is pushed to filter the `sharp` target into the `next` target at the specified roughness level.
    e. A final step is pushed to swap `this.next` into `this.shown` and reset `this.next`.

## Changing it
### Adjusting Capture Frequency
1. Modify the constant `INTERVAL` at the top of the file to change the minimum time between sky captures in milliseconds.
2. If the change affects rendering performance, consider modifying the logic within `this.begin` to check against a different time threshold.

### Changing Cubemap Resolution or Levels
1. Modify the constant `SIZE` (currently 128) to change the resolution of the cubemap faces.
2. Modify the constant `LEVELS` (currently 6) to change the number of roughness levels stored in the cubemap.
3. Update the call to `new CubeTarget(gl, SIZE, Math.log2(SIZE) + 1, hdr)` inside `this.parts` to reflect the new resolution.
4. Update the loop bounds in `this.begin` (e.g., `for (let level = 1; level < LEVELS; level++)`) to match the new `LEVELS` constant.

## Contracts & pitfalls
- The `update` method relies on `this.gl` being set via `setGl` before any meaningful operation can occur.
- The capture sequence relies on `SkyState.same` accurately determining if a re-capture is necessary; if the input `sky` or `background` changes subtly, a capture will start.
- The cubemap levels are indexed by roughness, with level 0 being the sharpest result from `sharp.average()`.
- The `withPlainState` method temporarily disables blending, culling, and depth testing; any external state relying on these being enabled during the draw steps will be affected.

## Configuration
No configuration.
