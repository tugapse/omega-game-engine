# ReflectionProbe (`src/reflections/reflection-probe.ts`)

This file implements the `ReflectionProbe` as an `EntityBehaviour`, responsible for capturing and storing environmental reflections within a defined cubic volume around an entity.

## Look here to
- How to trigger a scene capture for the `ReflectionProbe`?
- Where are the parameters for controlling reflection intensity and ambient contribution set?
- How does the probe determine if a world point falls within its reflection volume?
- What is the process for serializing and deserializing the `ReflectionProbe` state?
- How does the probe handle its update frequency based on `ProbeUpdate` modes?

## Not here
- The definition of `EntityBehaviour` is in [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure for serialized data is defined in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md).
- The logic for range constraints is handled by `NumberRange` in [core/range.ts](/core/range.md).

## How it works
### Initializing and Updating
1. The `ReflectionProbe` is instantiated via `ReflectionProbe.instanciate()`, inheriting from `EntityBehaviour`.
2. The probe's update mode (`updateMode`) dictates when capture occurs: `ProbeUpdate.Load` (on load/move), `ProbeUpdate.Frames` (periodically based on `everyFrames`), or `ProbeUpdate.Script` (only when `capture()` is called).
3. `capture()` sets `requested = true`, signaling the need for a new photograph.
4. The renderer uses the probe's transform to calculate the bounding box using `worldToBox(out)` and `size(out)`.
5. The probe's photographs are stored in the `cube` property, which is set by the renderer.

### Checking Containment
1. To check if a world point is inside the probe's volume, `contains(point)` first calls `worldToBox(box)` to get the inverse transformation matrix.
2. It then calls the static method `ReflectionProbe.inBox(point, toBox)` to check if the point, transformed into local space, falls within the defined boundaries (0.5 +/- margin).

## Changing it
### Adjusting Reflection Capture Frequency
1. Modify the `updateMode` property on the `ReflectionProbe` instance.
2. If using `ProbeUpdate.Frames`, adjust the `everyFrames` `NumberRange` to change the renewal interval.
3. Ensure the rendering system respects the new `updateMode` when triggering captures.

### Changing the Reflection Volume Size
1. Modify the `blend` `NumberRange` to change the effective distance the probe considers for reflection blending.
2. Adjust the `range` `NumberRange` to change the maximum distance the probe can see.
3. Update the logic in `worldToBox` if the default assumption of a 1m side box around the origin needs to change.

## Contracts & pitfalls
- The `cube` property must be set by the renderer; it is `null` initially.
- The `eye` vector must be correctly positioned relative to the probe's entity transform for accurate capture.
- The `worldToBox` method relies on `this.parent.transform.modelMatrix` being valid for the entity.
- `inBox` assumes a default margin of `NONE` ([0, 0, 0]) if not provided.

## Configuration
No configuration.
