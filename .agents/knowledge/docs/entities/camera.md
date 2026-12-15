# Camera (`src/entities/camera.ts`)

This file defines the `Camera` entity, which manages the view and projection matrices necessary for rendering the 3D scene, and provides utility functions for coordinate space transformations.

## Look here to
- How do I change the default projection type from PERSPECTIVE to ORTHOGRAPHIC?
- Where is the logic to find the primary camera for a scene, specifically checking for `isMain` or `targetTexture`?
- How can I modify the parameters (FOV, aspect ratio, clipping planes) used to calculate the projection matrix?
- What is the correct way to convert a 2D screen coordinate back into a 3D world ray for picking?
- How should I update the camera matrices when the viewport size changes?

## Not here
- The definition of `SceneEntity` or its base methods: see [./entity.md](/src/entities/entity.md).
- The definition of `Transform` used by the camera: see [core/transform.md](/src/core/transform.md).
- The enumeration values for entity types: see [enums/entity-type.enum.md](/src/enums/entity-type.enum.md).
- The structure for saving/loading camera state: see [interfaces/json-serialized-data.ts](/src/interfaces/json-serialized-data.ts).

## How it works
### Initialization and Setup
1. A `Camera` instance is created, initializing `_projectionMatrix` and `_viewMatrix` to empty `mat4`s.
2. `initialize()` calls `updateProjectionMatrix()` and `updateViewMatrix()` before calling `super.initialize()`.

### Updating Matrices
1. `updateProjectionMatrix()` determines the projection type via `cameraType`.
2. If `CameraType.PERSPECTIVE`, `mat4.perspective` is used with `fieldOfView`, `aspectRatio`, `nearPlane`, and `farPlane`.
3. If `CameraType.ORTHOGRAPHIC`, `mat4.ortho` is used, calculating bounds based on `orthoSize` and `aspectRatio`.
4. `updateViewMatrix()` calculates the view matrix using `mat4.lookAt`, deriving the camera's position from `this.transform.worldPosition` and its target from `this.transform.forward`.

### Frame Update
1. `update(ellapsed)` calls `updateViewMatrix()` to ensure the view matrix reflects the latest transform, then calls `super.update(ellapsed)`.

### Coordinate Transformation Flow
1. `worldToScreenPosition()`: Takes a world position, multiplies it by the combined view-projection matrix, performs perspective division (dividing by the 4th component), and scales/shifts the resulting NDC coordinates to pixel space.
2. `screenToWorldRay()`: Takes screen coordinates, converts them to NDC, calculates the inverse of the view-projection matrix, transforms the near (-1.0) and far (1.0) NDC points into world space, performs perspective division, and calculates the normalized direction vector between the resulting origin and far point.
3. `screenToWorldPosition()`: Calls `screenToWorldRay()` to get the ray, and then uses `vec3.scaleAndAdd` to move from the ray origin along the ray's direction by the specified `distance`.

## Changing it
### Changing the default main camera selection logic
1. Modify `Camera.findMain(entities)` to change the priority order (e.g., prioritize cameras with `targetTexture` over those without).
2. Ensure any calling code that relies on the current fallback order is updated.

### Adjusting Orthographic Projection Bounds
1. Modify the calculation inside `updateProjectionMatrix()` within the `else` block (for `CameraType.ORTHOGRAPHIC`).
2. Adjust the formulas for `orthoLeft`, `orthoRight`, `orthoBottom`, and `orthoTop` if the desired scaling behavior changes relative to `orthoSize`.

## Contracts & pitfalls
- The `_viewMatrix` and `_projectionMatrix` must be updated via `refreshMatrices()` or `initialize()` before `worldToScreenPosition()` or `screenToWorldRay()` are called, as these methods rely on the matrices being current.
- `worldToScreenPosition()` assumes the camera's transform is valid and up-to-date when called.
- `screenToWorldRay()` relies on the inverse of the view-projection matrix being mathematically invertible; division by zero checks are present for the 4th component.
- The `mainCamera` static getter relies on `setMainCamera` having been called or `findMain` having successfully identified a camera.

## Configuration
No configuration.
