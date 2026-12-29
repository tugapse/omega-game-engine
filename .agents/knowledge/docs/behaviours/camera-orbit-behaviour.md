# CameraOrbitBehaviour (`src/behaviours/camera-orbit-behaviour.ts`)

This file implements the `CameraOrbitBehaviour`, which controls a camera's position and orientation by orbiting around a specified target point using mouse input for control.

## Look here to
- How to change the camera's orbit speed or zoom sensitivity.
- Where to adjust the minimum or maximum allowed camera distance.
- How to implement automatic rotation of the camera around the target.
- How to programmatically frame the camera to fit a given bounding box.
- How to modify which mouse buttons control orbiting versus panning.

## Not here
- The definition of the `EntityBehaviour` base class ([behaviours/entity-behaviour.md]).
- The structure of mouse input events ([core/input.md]).
- Serialization/deserialization logic for other components ([interfaces/json-serialized-data.md]).

## How it works
### Initialization
1. `initialize()` sets the internal desired states (`_desiredTarget`, `_desiredDistance`, etc.) from the current instance properties (`this.target`, `this.distance`, etc.).
2. It clamps the initial distance and pitch, updates the instance properties, and calls `applyTransform()`.

### Update Loop (Frame-by-Frame Control)
1. `update(elapsed)` checks for mouse button states to determine if orbiting or panning is active.
2. If orbiting is active, `_desiredYaw` and `_desiredPitch` are adjusted based on `Mouse.mouseMovement` and `orbitSpeed`. If not orbiting, and `autoRotateSpeed` is non-zero, `_desiredYaw` is incremented by `autoRotateSpeed * elapsed`.
3. If panning is active, `_desiredTarget` is moved by scaling `Mouse.mouseMovement` against the current camera's `transform.right` and `transform.up` vectors.
4. If `Mouse.wheelY` is non-zero, `_desiredDistance` is scaled exponentially by `zoomSpeed`.
5. Damping is applied: `yaw`, `pitch`, and `distance` are smoothly interpolated towards their respective `_desired` values using the `damping` factor.
6. `vec3.lerp` is used to smoothly move the `this.target` towards `_desiredTarget` using the damping factor.
7. `applyTransform()` is called to update the entity's local position and orientation based on the calculated spherical coordinates.

### Transformation Calculation
1. `applyTransform()` calculates the camera's world position (`x`, `y`, `z`) using spherical coordinates (distance, pitch, yaw) relative to the `target`.
2. It sets the entity's local position to this calculated point and calls `this.transform.lookAt(this.target)` to orient the camera correctly.

## Changing it
### Adjusting Camera Sensitivity
1. Modify `orbitSpeed` to change the rotation rate per pixel drag.
2. Modify `panSpeed` to change how much the target shifts per pixel drag.
3. Modify `zoomSpeed` to change the distance change per wheel tick.

### Implementing Bounding Box Framing
1. Call `frameBounds(min, max, fovDegrees, padding)` on the instance.
2. This updates `this.minDistance`, `this.maxDistance`, `this._desiredTarget`, and `this.distance` based on the input geometry and FOV.

## Contracts & pitfalls
- The camera's position is always derived from spherical coordinates relative to `this.target` via `applyTransform()`.
- `pitch` is strictly constrained between `minPitch` and `maxPitch` to prevent gimbal lock/flipping.
- `distance` is strictly constrained between `minDistance` and `maxDistance`.
- `setTarget` and `setOrbit` allow for an `immediate` flag to bypass damping and snap instantly.
- The panning calculation relies on the assumption that `this.transform.right` and `this.transform.up` are correctly oriented in the engine's coordinate system.

## Configuration
No configuration.
