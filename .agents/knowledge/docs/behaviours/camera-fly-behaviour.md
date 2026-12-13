# CameraFlyBehaviour (`src/behaviours/camera-fly-behaviour.ts`)

This file implements a free-look camera controller, allowing movement via keyboard input and rotation via mouse input, while supporting both perspective and orthographic camera modes.

## Look here to
- How to change the default movement speed or rotation sensitivity for the flycam.
- Where to modify the key bindings for forward, backward, or boosting movement.
- How to adjust the dampening factors for movement or rotation smoothing.
- How to implement custom logic when the camera is in orthographic mode (e.g., changing zoom scaling).
- Where to find the logic that translates camera direction into initial yaw and pitch angles upon initialization.

## Not here
- The definition of `Camera` or `CameraType`: located in [entities/camera.md](/entities/camera.md).
- The structure of input events (e.g., `Keybord.keyDown`): defined in [core/input.md](/core/input.md).
- The core mathematical operations for 3D transformations: found in [core/transform.md](/core/transform.md).
- Serialization/deserialization logic: handled by [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md).

## How it works
### Initialization Flow
1. `CameraFlyBehaviour.instanciate()` is called to create an instance.
2. `initialize()` is called, which reads the parent entity's `transform.forward` vector.
3. `_currentPitch` and `_currentYaw` are calculated from the forward vector using `Math.asin` and `Math.atan2` to establish the initial camera orientation.
4. `super.initialize()` is called.

### Frame Update Flow
1. `update(ellapsed)` is called, which delegates to `updateInput(ellapsed)`.
2. `updateInput(ellapsed)` calls `updateMoveVelocity(ellapsed)`, `updateScrollVelocity(ellapsed)`, and `updatePanVelocity(ellapsed)`.
3. `updateMoveVelocity(ellapsed)` calculates acceleration based on keyboard states (`Keybord.keyDown`) and updates `_forwardVelocity`, `_strafeVelocity`, and `_upVelocity`, applying dampening if no movement keys are pressed.
4. `updateScrollVelocity(ellapsed)` modifies `_forwardVelocity` based on `Mouse.wheelY`.
5. `updatePanVelocity(ellapsed)` modifies `_upVelocity` and `_strafeVelocity` if the pan mouse button (`this.lookMouseButtons.pan`) is held.
6. `applyMovementVelocity(transform, ellapsed)` calculates the movement vector:
    - If the parent is an Orthographic Camera (`CameraType.ORTHOGRAPHIC`), movement scales `camera.orthoSize` based on `_forwardVelocity` and scales pan/strafe velocity by `orthoPanModifier`.
    - Otherwise, movement is calculated directly using `transform.forward`, `transform.right`, and `transform.up`.
    - The final vector is applied to the `transform` using `transform.translate`.
7. `applyRotationVelocity(transform, ellapsed)` calculates rotation:
    - If the look mouse button (`this.lookMouseButtons.look`) is held, `_currentYaw` and `_currentPitch` are adjusted based on `Mouse.mouseMovement`.
    - `_currentPitch` is clamped between -90 and 90 degrees.
    - Yaw and Pitch are converted to quaternions (`yawQuat`, `pitchQuat`) and multiplied to get `finalRotation`.
    - `transform.worldRotationQuat` is updated by smoothly interpolating (`quat.slerp`) between the current rotation and `finalRotation` using `rotationDampening`.

## Changing it
### Adjusting Movement Speed and Dampening
1. Modify `this.moveSpeed`, `this.rotationSpeed`, `this.rotationDampening`, or `this.moveDampening` properties directly on the `CameraFlyBehaviour` instance.
2. If the effect is too subtle or too aggressive, adjust `this._acceleration` (protected member).

### Changing Input Mappings
1. Modify the `moveKeys` object to change which key corresponds to forward, back, etc.
2. Modify the `lookMouseButtons` object to change which mouse buttons trigger panning or looking.

### Modifying Orthographic Camera Behavior
1. Locate `applyMovementVelocity`.
2. Change the logic inside the `if (isOrthographic)` block to alter how `camera.orthoSize` is modified or how `movementVector` is scaled when the camera is orthographic.

## Contracts & pitfalls
- The behaviour relies on the parent entity having a valid `transform` object available during `updateInput`.
- The `initialize()` method assumes the parent's forward vector is meaningful for determining initial pitch/yaw.
- The rotation logic uses `quat.slerp` with `rotationDampening`; setting this value too high (close to 1) will result in very slow, almost immediate rotation, while too low may feel jerky.
- The `applyRotationVelocity` contains a FIXME regarding a missing member variable that should be addressed for correctness.
- The orthographic mode scaling logic depends on the assumption that `camera.orthoSize` is meaningful for scaling movement in that mode.

## Configuration
No configuration.
