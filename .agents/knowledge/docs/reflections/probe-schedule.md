# ProbeSchedule (`src/reflections/probe-schedule.ts`)

This file manages the scheduling and timing logic for reflection probes within a scene, determining which probe should be photographed next based on scene stability and probe configuration.

## Look here to
- determine the next `ReflectionProbe` to photograph given a list of probes and entities.
- check if a `ReflectionProbe` is due for an update based on time or frame count.
- find out how the scene loading state (`this.loaded`) is tracked for scheduling purposes.
- understand the criteria for determining if a probe is visible within the current view frustum.

## Not here
- The definition or structure of `ReflectionProbe` or `SceneEntity` itself ([entities/entity.md]).
- The implementation details of frustum culling ([core/render/culling.md]).
- The specific logic for rendering behavior setup ([behaviours/renderer/renderer-behaviour.md]).

## How it works
### Determining the next probe to photograph
1. Call `next(probes, entities, now, planes)`: If `probes` is empty, return `null`.
2. Call `look(entities, now)` to update scene loading status.
3. Iterate through all `probes`:
    a. Check if the probe is due using `due(probe, now, planes)`.
    b. If due, track the probe that has waited the longest (smallest `frame` value in `this.taken`).
4. Return the selected `ReflectionProbe` or `null`.

### Updating probe state
1. Call `begin(probe, now)`: This records the probe's current state (shape, time, frame, loaded count) into `this.taken` before photography begins.

### Scene loading check
1. Call `look(entities, now)`: Checks if the time elapsed since the last look (`now - this.looked`) is less than `LOOK`, or if the scene has been quiet for less than `QUIET`, or if the scene has been active for less than `LATEST`.
2. If checks pass, update `this.looked` to `now`.
3. Count entities where `ProbeSchedule.isIn(e)` is true, and update `this.loaded` if the count differs from the previous `this.loaded`.

## Changing it
### Adjusting probe update frequency
1. Modify the `ProbeUpdate` logic within `due()` to change when a probe is considered due based on `probe.everyFrames.value`.
2. If changing frame-based updates, ensure the corresponding `ReflectionProbe` configuration supports the new frequency.

### Changing scene stability thresholds
1. Modify the constants `QUIET` or `LATEST` at the top of the file to change the time window for scene stability checks in `look()`.
2. If changing `LOOK`, this affects how often the scene loading state is re-evaluated.

## Contracts & pitfalls
- The `WeakMap` `this.taken` relies on `ReflectionProbe` instances remaining stable for correct lookups.
- The `due()` method relies on `ProbeSchedule.shapeOf(probe)` producing a consistent string representation for a given probe configuration; changes to how `shapeOf` calculates this string will break state tracking.
- `isIn()` assumes that if `mainTex` exists, `isImageLoaded` is the definitive state for determining if an entity is ready for reflection capture.
- The `next()` method prioritizes the oldest due probe; if multiple are due simultaneously, the one with the lowest recorded frame number is chosen.

## Configuration
No configuration.
