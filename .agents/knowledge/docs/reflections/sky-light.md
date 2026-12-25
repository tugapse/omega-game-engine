# SkyLight (`src/reflections/sky-light.ts`)

This class manages the dynamic representation of a scene's ambient light, smoothly transitioning between captured sky light data.

## Look here to
- how to capture the initial sky light from a `CubeTarget`
- how to smoothly transition the current light towards a newly captured sky light
- where to find the `CubeReader` instance used for light sampling
- how to clean up resources associated with the sky light system

## Not here
- The definition of `AmbientHarmonics` or its structure ([./ambient-harmonics.md]).
- The implementation details of reading cubemaps, handled by `CubeReader` ([./cube-reader.md]).
- The structure of the input light data provided by `CubeTarget` ([./cube-target.md]).

## How it works
### Initial Capture
1. The `SkyLight` is initialized with a `WebGL2RenderingContext` to create a `CubeReader`.
2. The `capture(from: CubeTarget)` method is called with the first `CubeTarget`.
3. It calculates the appropriate light level based on `from.size` and `SIDE`.
4. If `this.target` is null (first capture), it computes the initial `this.target` using `this.reader.now(from, level)` and sets `this.shown` to this initial target.

### Updating Light State
1. The `update(now: number)` method is called with the current time.
2. It first attempts to get new light faces using `this.reader.take()`. If faces are present, `this.target` is updated using `AmbientHarmonics.of(faces, SIDE)`.
3. It calculates a smoothing `step` based on the time elapsed since `this.last` and the constant `EASE`.
4. If `this.target` exists, it iterates through `AMBIENT_FLOATS`, blending the existing `this.shown` with the new `this.target` using the calculated `step`.
5. `this.last` is updated to `now`.

## Changing it
### Adjusting the smoothing rate
1. Modify the `EASE` constant to change how quickly the light transitions towards the new sky.
2. If changing `EASE` requires different time scaling, update the division factor in the `step` calculation within `update`.

### Changing the light sampling resolution
1. Modify the `SIDE` constant to change the number of texels summed up for the light calculation.
2. If changing `SIDE` affects required memory, ensure `AMBIENT_FLOATS` remains consistent with the new light representation.

## Contracts & pitfalls
- The `capture` method assumes that if `this.target` is null, the initial capture must succeed for the scene to be lit.
- The `update` method relies on `this.last` being correctly set on the first call to ensure smooth time-based interpolation.
- The `this.shown` array must always be initialized to match the size of `AMBIENT_FLOATS` for correct blending.
- The `dispose()` method must be called to release resources held by `this.reader`.

## Configuration
No configuration.
