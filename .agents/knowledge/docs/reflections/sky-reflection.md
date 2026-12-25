# SkyReflection (`src/reflections/sky-reflection.ts`)

This class manages the capture, filtering, and updating of a scene's sky cubemap texture, providing both the texture and associated sky light data for rendering surfaces.

## Look here to
- How to trigger a new sky capture when the scene's sky or background changes.
- Where to find the current sky cubemap texture (`texture`) or the associated sky light data (`light`).
- How to ensure the cubemap is updated incrementally over time using `update`.
- What to do when disposing of the `SkyReflection` instance to free GPU resources.

## Not here
- The specific logic for rendering the sky capture itself is in `SkyCapture` ([./sky-capture.md]).
- The filtering process, which creates mip levels, is handled by `CubeFilter` ([./cube-filter.md]).
- The state comparison logic used to decide if a capture is needed is in `SkyState` ([./sky-state.md]).

## How it works
### Initializing/Updating the Reflection
1. The `update` method is called, checking if `this.gl` is set; if not, it returns 0.
2. If `this.steps` is empty, `this.begin` is called, which checks if a capture is necessary based on `SkyState.ready(sky)` and `SkyState.same(this.state, state)`.
3. If a capture is needed, `this.begin` populates `this.steps` with drawing and processing tasks.
4. The method then splices steps from `this.steps` (up to one if `this.shown` exists) and executes them via `this.withPlainState`.
5. `this.skyLight?.update(now)` is called to update the light data.
6. Finally, `this.bind(gl)` makes the current cubemap available for rendering.

### Planning a New Capture (`this.begin`)
1. Checks if a capture is required: if `this.shown` exists and the time since `this.started` is less than `INTERVAL`, it exits early.
2. It creates a new `SkyState` and compares it to `this.state`; if they are the same, it exits.
3. If a change is detected, `this.state` and `this.started` are updated.
4. A sequence of steps is pushed to `this.steps`:
    a. Draw the initial capture to `sharp` for all faces using `capture.draw`.
    b. Average the sharp map and draw the first mip level to `next` using `filter.draw`.
    c. If `sky` is present, capture the sky light data using `skyLight.capture(sharp)`.
    d. Loop from level 1 to `LEVELS - 1`, drawing subsequent mip levels using `filter.draw`.
    e. Swap `this.next` into `this.shown` and update `this.next` to the old `this.shown`.

## Changing it
### Adjusting Capture Frequency
1. Modify the constant `INTERVAL` to change the minimum time (in ms) between sky captures.
2. If you need to change the capture interval based on scene properties, you must modify the logic inside `this.begin` to incorporate that check before the time comparison.

### Changing Cubemap Resolution
1. Modify the constant `SIZE` to change the resolution of the cubemap faces.
2. Update the `CubeTarget` initialization within `this.parts` to reflect the new `SIZE`.

## Contracts & pitfalls
- The `update` method relies on `this.steps` being populated by `this.begin` before any drawing occurs; if `this.steps` is empty and `this.shown` is null, nothing happens until `this.begin` is called.
- The cubemap levels are determined by `LEVELS` (6) and `SIZE` (128); changing these requires updating related logic in `this.parts` and `this.begin`.
- The `update` method assumes that if `this.shown` is present, it is ready to be bound, even if the capture process is ongoing (handled by `this.steps.splice(0, this.shown ? 1 : this.steps.length)`).
- The `withPlainState` method temporarily disables `gl.BLEND`, `gl.CULL_FACE`, and `gl.DEPTH_TEST` during drawing steps; ensure any custom drawing logic respects this state change.

## Configuration
No configuration.
