# CameraOrbitBehaviour (`src/behaviours/camera-orbit-behaviour.ts`)

This file implements the `CameraOrbitBehaviour`, which controls a camera orbiting a specified target point using mouse input for rotation, panning, and zooming.

## Look here to
- How to implement or modify the camera's orbit speed or zoom sensitivity.
- Where to set the pivot point (`target`) for the camera orbit.
- How to force the camera to fit an entire bounding box into view (`frameBounds`).
- How the camera state is serialized to and deserialized from JSON.
- How to change which mouse buttons control orbiting or panning.

## Not here
- The definition of the input events or mouse state: handled by [core/input.md](/core/input.md).
- The structure of the serialized data object: defined in [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The overall system initialization: managed by [index.md](/index.md).

## How it works
### Initializing State
1. `initialize()` is called: It copies the current `target`, `distance`, `yaw`, and `pitch` to internal desired state variables (`_desiredTarget`, etc.).
2. The current `distance` and `pitch` are clamped using `clampDistance` and `clampPitch`.
3. `applyTransform()` is called to set the initial camera position and orientation based on the current state.

### Updating Camera State (Per Frame)
1. `update(elapsed)` checks for mouse button states (`orbiting`, `panning`) and wheel input (`Mouse.wheelY`).
2. If orbiting, `_desiredYaw` and `_desiredPitch` are adjusted based on mouse movement scaled by `orbitSpeed`.
3. If panning, `_desiredTarget` is adjusted based on mouse movement scaled by `panSpeed` using the camera's current `right` and `up` vectors.
4. If wheel input is detected, `_desiredDistance` is scaled by an exponential factor derived from `zoomSpeed`.
5. Damping is applied: `yaw`, `pitch`, and `distance` are smoothly interpolated towards their respective `_desired` values using the `damping` factor.
6. `target` is interpolated towards `_desiredTarget` using `vec3.lerp` with the damping factor.
7. `applyTransform()` is called to update the entity's transform based on the new calculated state.

### Applying Transform
1. `applyTransform()` calculates the camera's world position (`x`, `y`, `z`) using spherical coordinates derived from `target`, `distance`, `pitch`, and `yaw`.
2. The entity's transform is set to this calculated position, and `transform.lookAt(this.target)` is called to orient the camera correctly.

## Changing it
### Adjusting Damping or Speed
1. Modify the `damping` property to change the smoothness of movement.
2. Adjust `orbitSpeed`, `panSpeed`, or `zoomSpeed` to change input sensitivity.
3. If changing behavior, ensure `update()` logic correctly uses the new constants.

### Implementing Auto-Rotation
1. Set `autoRotateSpeed` to a non-zero value.
2. Ensure the `autoRotateSpeed` is correctly passed into the `update()` method's logic path.

### Changing Frame Bounds Calculation
1. Modify the logic inside `frameBounds()` to change how `radius` is calculated (e.g., using different dimensions from `min`/`max`).
2. Adjust the default `fovDegrees` or `padding` values if the fit calculation needs tuning.

## Contracts & pitfalls
- The camera relies on `Mouse` from [core/input.md](/core/input.md) to provide current button states and movement deltas.
- `applyTransform()` assumes `this.parent` exists; if `this.parent` is null, the transformation is skipped.
- `setTarget` and `setOrbit` use internal desired states (`_desired...`) and only apply changes immediately if `immediate` is true, otherwise, they are subject to damping in `update()`.
- `frameBounds` modifies `minDistance` and `maxDistance` properties, which affect subsequent updates.

## Configuration
No configuration.
