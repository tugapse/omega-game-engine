# Camera (`src/entities/camera.ts`)

This file defines the `Camera` entity, which manages the view and projection matrices necessary for rendering a 3D scene, supporting both perspective and orthographic projections.

## Look here to
- How do I find the designated main camera for the scene?
- What parameters control the camera's projection type (perspective vs. orthographic)?
- Where is the logic to convert a 2D screen coordinate back into a 3D world ray for picking?
- How do I ensure the camera matrices are updated when the viewport size changes?
- What fields must be serialized/deserialized when saving/loading a camera state?

## Not here
- The definition of the base `SceneEntity` class or its lifecycle methods ([./entity.md](/src/entities/entity.md)).
- The structure of the data used for serialization ([interfaces/json-serialized-data.ts](/src/interfaces/json-serialized-data.ts)).
- The implementation details of the `Transform` component ([core/transform.ts](/src/core/transform.ts)).

## How it works
### Finding the Main Camera
1. Call `Camera.findMain(entities)` with the scene's entities.
2. The function iterates through entities, collecting all `Camera` instances.
3. It returns the first camera where `isMain` is true.
4. If none is found, it returns the first active camera that does not have a `targetTexture`.
5. If still none is found, it returns `null`.

### Camera Initialization and Update
1. When a `Camera` instance is created, `_projectionMatrix` and `_viewMatrix` are initialized as empty `mat4`s.
2. The `initialize()` method calls `updateProjectionMatrix()` and `updateViewMatrix()`.
3. The `update(ellapsed)` method calls `updateViewMatrix()` every frame.
4. `updateProjectionMatrix()` calculates the projection matrix:
    - If `cameraType` is `PERSPECTIVE`, it uses `mat4.perspective` with `fieldOfView`, `aspectRatio`, `nearPlane`, and `farPlane`.
    - If `cameraType` is `ORTHOGRAPHIC`, it calculates `orthoLeft`, `orthoRight`, `orthoBottom`, and `orthoTop` based on `orthoSize` and `aspectRatio` and uses `mat4.ortho`.
5. `updateViewMatrix()` calculates the view matrix using `mat4.lookAt`, deriving the camera position from `this.transform.worldPosition` and the target from `this.transform.forward`.

### World to Screen Conversion
1. `worldToScreenPosition` first creates the combined `viewProjectionMatrix` by multiplying `_projectionMatrix` and `_viewMatrix`.
2. The input `worldPosition` is converted to a `vec4` (with $w=1.0$) and transformed by the `viewProjectionMatrix` to get clip-space coordinates.
3. Perspective division is performed by dividing $x, y, z$ by $w$ (the fourth component).
4. The resulting Normalized Device Coordinates (NDC) are scaled and shifted to map to pixel coordinates based on `viewportWidth` and `viewportHeight`.

### Screen to World Ray Generation
1. `screenToWorldRay` converts screen coordinates to NDC by applying standard viewport transformations.
2. It calculates the combined `viewProjectionMatrix` and then inverts it to get `inverseViewProjectionMatrix`.
3. It transforms the NDC points corresponding to the near plane ($z=-1$) and far plane ($z=1$) using the inverse matrix to get their world space coordinates.
4. Perspective division is applied to these world points.
5. The ray origin is the near point in world space, and the direction is the normalized vector from the origin to the far point in world space.

## Changing it
### Changing Projection Type Defaults
1. Modify the default value of `cameraType` in the `Camera` constructor or instantiation logic.
2. If changing the default projection, ensure any dependent systems that rely on the default projection matrix calculation are updated.

### Modifying Orthographic Size Calculation
1. Change the calculation of `orthoLeft`, `orthoRight`, `orthoBottom`, or `orthoTop` within `updateProjectionMatrix()` when `cameraType` is `ORTHOGRAPHIC`.
2. If the change affects how the viewing volume is defined, update any related systems that consume `orthoSize`.

### Customizing Ray Casting Logic
1. Modify the NDC conversion formulas within `screenToWorldRay` if the coordinate system assumptions change.
2. If the ray direction calculation needs to incorporate additional scene data, modify the logic after obtaining `nearPointWorld` and `farPointWorld`.

## Contracts & pitfalls
- The `_mainCamera` static property relies on `setMainCamera` being called correctly before `findMain` is used in a scene setup.
- `updateViewMatrix` assumes `this.transform` (inherited from `SceneEntity`) is correctly set and updated before it is called.
- `worldToScreenPosition` requires `clipSpacePosition[3]` not to be zero to prevent division by zero; the fallback returns (0, 0).
- `screenToWorldRay` requires the inverse of the view-projection matrix to be computable; division by zero checks are in place for the resulting world points.
- `toJSONObject` relies on `background` being an array of exactly 4 numbers if it is not `null`.

## Configuration
No configuration.
