## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **CameraFlyBehaviour** | [src/behaviours/camera-fly-behaviour.ts](/src/behaviours/camera-fly-behaviour.ts) |

This component implements a free-look camera controller, often referred to as "flycam" or "FPS camera." Its primary responsibility is to manage the movement and rotation of an attached `Entity` in a 3D scene, allowing for continuous, physics-like control via keyboard and mouse input. It handles acceleration, dampening, and specialized logic for orthographic camera modes.

This behaviour acts as a controller attached to an `Entity` to dictate its `Transform`. It relies heavily on input systems like [../core/input/](src/core/input.md) and utilizes mathematical utilities from `gl-matrix` to calculate and apply positional and rotational changes to the entity's state, extending the base functionality provided by [./entity-behaviour.md](/src/behaviours/entity-behaviour.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ICameraMoveKeys` | Interface | Defines string mappings for directional movement keys (forward, back, left, right, up, down, boost). |
| `ICameraMouseButtons` | Interface | Defines numeric mappings for mouse buttons used for panning and looking. |
| `CameraFlyBehaviour` | Class | Implements the camera control logic, extending `EntityBehaviour`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The behaviour operates in a frame-based update loop (`update`). It first processes input to calculate desired velocities (`_forwardVelocity`, `_strafeVelocity`, `_upVelocity`) based on key presses and mouse movements. It then applies these velocities to the `Transform` using `applyMovementVelocity`, which branches logic based on whether the parent camera is in orthographic mode. Rotation is handled separately by accumulating yaw and pitch angles, which are then smoothed using `quat.slerp` before being applied to the `worldRotationQuat`.
- **Side Effects:** Mutates the `Transform` object of the parent entity by translating and rotating it. It reads state from the global input systems (`Keybord`, `Mouse`).
- **Error Handling:** Implements clamping for pitch rotation between -90 and 90 degrees. It includes checks to prevent `orthoSize` from becoming zero or negative in orthographic mode.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../core/input/](src/core/input.md), [./entity-behaviour.md](/src/behaviours/entity-behaviour.md), [../interfaces/json-serialized-data.md](/src/interfaces/json-serialized-data.md), [../core/transform.md](/src/core/transform.md), [../entities/camera.md](/src/entities/camera.md)