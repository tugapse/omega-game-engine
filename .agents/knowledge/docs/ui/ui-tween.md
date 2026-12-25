# UiTweens (`src/ui/ui-tween.ts`)

This file manages and executes time-based animations (tweens) for properties within objects, allowing values to transition smoothly from a starting state to a target state over a specified duration.

## Look here to
- How to define and start a new animation from a current object state to a target state using `to()`.
- How to halt all ongoing animations affecting a specific object using `stop()`.
- Where to find the mathematical functions for different easing curves like `easeIn` or `bounce`.
- How to advance the animation state based on elapsed time by calling `update(elapsed)`.

## Not here
- The definition of the easing functions themselves; they are static methods within this file.
- The structure of the objects being animated; the system infers fields from the input objects.

## How it works
### Starting a Tween
1. Call `UiTweens.to(object, target, duration, ease, delay)` to initiate a movement.
2. Inside `to()`, `UiTweens.tracks(object as Record<string, any>, target)` recursively determines all necessary `Track` objects by inspecting the `target` structure against the current `object`.
3. The system calls `this.drop(...)` to check if any existing running tweens are already tracking the same fields on the object; if so, the new tween is effectively ignored or superseded by the drop logic.
4. A new `Running` state is pushed into `this.running` array, containing the tracks, timing parameters, and a `done` callback.

### Updating Animation State
1. Call `UiTweens.update(elapsed)` to process time.
2. The loop iterates over `this.running` tweens, incrementing `r.time` by `elapsed`.
3. If `r.time` is less than `r.delay`, the tween is skipped.
4. If the delay has passed, the starting value (`t.from`) is set to the object's current value if the tween is just starting (`before < r.delay`).
5. The progress (`part`) is calculated based on `r.time` relative to `r.duration`, clamped between 0 and 1.
6. The easing function `r.ease(part)` is applied to get the final interpolation factor `k`.
7. Each track's field in the object is updated: `t.object[t.field] = part === 1 ? t.to : t.from + (t.to - t.from) * k`.
8. If `part === 1`, the tween is marked as finished and added to `ended`.
9. After iteration, finished tweens are removed from `this.running`, and their `done(true)` callback is executed.

### Dropping Tracks
1. Call `this.drop(which)` to remove tracks matching the predicate `which`.
2. The loop iterates over `this.running` tweens, filtering their `tracks` array based on `which(t)`.
3. If a tween runs out of tracks (`!r.tracks.length`), it is marked as stopped and added to `stopped`.
4. The `this.running` array is updated, removing stopped tweens, and their `done(false)` callback is executed.

## Changing it
### Modifying Easing Behavior
1. Update the `EASES` record in `src/ui/ui-tween.ts` to change the mathematical function for a specific `UiEase` type.
2. Ensure the new function adheres to returning a value between 0 and 1 for an input `t` between 0 and 1.

### Changing Tween Initialization Logic
1. Modify the `to()` method in `src/ui/ui-tween.ts` to alter how tracks are generated or how the initial state is captured.
2. If the logic relies on external object state, ensure that any calling code respects the new assumptions about the `object` input.

## Contracts & pitfalls
- The `update()` method must be called periodically with the correct `elapsed` time for animations to progress.
- The `to()` method relies on `UiTweens.tracks()` correctly traversing nested objects defined in `UiTarget` to find all mutable fields.
- The `stop()` method only stops tweens that explicitly track the provided `object` or its direct properties; it does not guarantee stopping all related animations if the object structure is complex or if other tweens reference its properties indirectly.
- The `UiTarget` structure must map to fields that are either `number` or another `UiTarget` for recursive tracking to function correctly.

## Configuration
No configuration.
