# AudioParam (`src/audio/audio-param.ts`)

This file provides the `SmoothParam` class, which wraps an `AudioParam` to smoothly transition its value over time using audio scheduling methods.

## Look here to
- How to ensure an audio parameter changes smoothly instead of instantly.
- Where the constant `GLIDE` is defined for smooth transitions.
- How to initialize a `SmoothParam` with a starting value.
- How to force an immediate value change on an `AudioParam`.

## Not here
- The definition of `AudioParam` or `BaseAudioContext`.
- The logic for creating or managing audio nodes.

## How it works
### Initializing SmoothParam
1. A `SmoothParam` is instantiated, taking an `AudioParam`, a `BaseAudioContext`, and an optional `start` value.
2. If `start` is provided, `this.set(start)` is called immediately to set the initial value.

### Setting a Smooth Value
1. The `set(value)` method is called with a new target `value`.
2. It checks if the new `value` is negligibly different from `this.last` (within $1e-4$); if so, it returns early.
3. `SmoothParam.glide` is called, passing the parameter, the new value, the current audio context time, and a flag indicating if the initial value was null.
4. `this.last` is updated to the new `value`.

### Gliding the Parameter
1. The static `glide` method checks if the target `value` is finite.
2. If the `jump` flag is true, `param.setValueAtTime(value, now)` is used for an immediate set.
3. Otherwise, `param.setTargetAtTime(value, now, GLIDE)` is used to schedule a smooth transition over the duration defined by `GLIDE`.

## Changing it
### Adjusting the Glide Duration
1. Modify the constant `GLIDE` at the top of the file to change the default transition time for `setTargetAtTime`.

## Contracts & pitfalls
- The `set` method includes a check (`Math.abs(value - this.last) < 1e-4`) to prevent unnecessary audio scheduling if the change is negligible.
- The `glide` static method requires `value` to be finite; non-finite values are ignored.
- The constructor relies on `this.ctx` (a `BaseAudioContext`) being available to provide `this.ctx.currentTime`.

## Configuration
No configuration.
