# CameraFlyBehaviour (`src/behaviours/camera-fly-behaviour.ts`)

This file implements a free-look camera controller, allowing movement via keyboard input and rotation via mouse input, while managing acceleration, dampening, and specialized orthographic camera scaling.

## Look here to
- How do I change the default key bindings for forward, back, or boost movement?
- Where is the logic to handle camera rotation when the mouse button designated for looking is pressed?
- How can I adjust the movement speed or the dampening factors for the flycam?
- What is the flow for applying movement when the camera is in orthographic mode versus perspective mode?
- How do I modify the acceleration rate used when applying movement?

## Not here
- The definition of the `Camera` entity or its `CameraType` is in ([entities/camera.md](/entities/camera.md)).
- The structure of input states like `Keybord.keyDown` is defined in ([core/input.md](/core/input.md)).
- The mathematical operations for 3D vectors and quaternions are handled by `gl-matrix` utilities, not defined here.

## How it works
### Main Update Flow
1. `update(ellapsed)` is called, which first calls `updateInput(ellapsed)`.
2. `updateInput(ellapsed)` checks if the behaviour is initialized and has a parent transform.
3. `updateMoveVelocity(ellapsed)` calculates desired forward, strafe, and up velocities based on keyboard input, applying acceleration or dampening.
4. `updateScrollVelocity(ellapsed)` adjusts `_forwardVelocity` based on mouse wheel input.
5. `updatePanVelocity(ellapsed)` adjusts `_upVelocity` and `_strafeVelocity` based on mouse panning input (if the pan button is held).
6. `applyMovementVelocity(transform, ellapsed)` translates the entity's transform using the calculated velocities, with special logic for orthographic cameras (scaling `orthoSize`).
7. `applyRotationVelocity(transform, ellapsed)` updates `_currentYaw` and `_currentPitch` based on mouse look input, clamps pitch between -90 and 90, and applies the resulting rotation using `quat.slerp` against the entity's current rotation.

### Orthographic Movement Flow
1. Inside `applyMovementVelocity`, if `this.parent` is a `Camera` with `CameraType.ORTHOGRAPHIC`, the movement logic diverges.
2. Forward velocity modifies `camera.orthoSize` instead of translating along the forward vector.
3. Strafe and up velocities are scaled by an `orthoPanModifier` derived from `camera.orthoSize` before being added to the movement vector.

## Changing it
### Adjusting Keyboard Movement Bindings
1. Modify the `moveKeys` object within `CameraFlyBehaviour` to change the string values for `forward`, `back`, `left`, `right`, `up`, `down`, or `boost`.
2. Ensure that the corresponding keys are correctly registered in the input system if they are new.

### Modifying Camera Rotation Sensitivity
1. Change the `rotationSpeed` property to alter how quickly the camera rotates per mouse movement unit.
2. Change the `rotationDampening` property to alter how quickly the rotation settles towards the target rotation.

### Implementing a New Movement Mode
1. Add a new property to `ICameraMoveKeys` if the new movement requires a distinct key mapping.
2. Update `updateMoveVelocity` to check for the new key state.
3. Implement the corresponding velocity update logic (e.g., `updateNewVelocity`) and call it from `updateMoveVelocity`.
4. Update `applyMovementVelocity` to use the new velocity component when calculating the final translation vector.

## Contracts & pitfalls
- The `initialize()` method relies on the entity's initial `transform.forward` vector to correctly set the starting `_currentYaw` and `_currentPitch`. If the initial transform is invalid, rotation state will be incorrect.
- Rotation is smoothed using `quat.slerp` with `rotationDampening`. If this value is set too high (close to 1), rotation will feel sluggish; if too low, it might feel jittery.
- In orthographic mode, forward velocity directly manipulates `camera.orthoSize`, which is clamped to a minimum of 0.1.
- The `applyRotationVelocity` contains a `FIXME` regarding a member variable that was removed from the `Camera` class; this must be addressed if rotation state needs to be persisted or accessed externally.

## Configuration
No configuration.
