# Camera (`src/entities/camera.ts`)

This file defines the `Camera` entity, which manages the view and projection matrices necessary for rendering a 3D scene, supporting both perspective and orthographic projections.

## Look here to
- How do I change the camera projection type from perspective to orthographic?
- Where is the logic to find the primary camera for a scene?
- How can I modify the camera's field of view or clipping planes?
- What is the process for converting a 2D screen coordinate back into a 3D world ray for picking?
- How should I update the camera matrices when the viewport dimensions change?

## Not here
- The definition of `SceneEntity` or its base methods: ([./entities/entity.md](/src/entities/entity.md)).
- The structure of serialized data: ([interfaces/json-serialized-data.ts](/src/interfaces/json-serialized-data.ts)).
- The definition of entity types: ([enums/entity-type.enum.ts](/src/enums/entity-type.enum.ts)).

## How it works
### Initializing the Camera
1. A `Camera` instance is created, initializing its internal projection and view matrices to empty `mat4` structures.
2. Upon calling `initialize()`, `updateProjectionMatrix()` and `updateViewMatrix()` are called, followed by the base class initialization.

### Updating Projection Matrix
1. `updateProjectionMatrix()` checks `cameraType`.
2. If `CameraType.PERSPECTIVE`, `mat4.perspective` is used with `fieldOfView`, `aspectRatio`, `nearPlane`, and `farPlane`.
3. If `CameraType.ORTHOGRAPHIC`, `mat4.ortho` is used, calculating `orthoLeft`, `orthoRight`, `orthoBottom`, and `orthoTop` based on `orthoSize` and `aspectRatio`.

### Updating View Matrix
1. `updateViewMatrix()` retrieves the camera's world position (`this.transform.worldPosition`) and forward direction (`this.transform.forward`).
2. It calculates the `lookAtTarget` by adding the forward vector to the position.
3. `mat4.lookAt` is used to compute `this._viewMatrix` using the position, target, and up vector (`this.transform.up`).

### Frame Update Cycle
1. The `update(ellapsed)` method calls `updateViewMatrix()` to account for movement/rotation.
2. The base class `super.update(ellapsed)` is then called.

### World to Screen Conversion
1. `worldToScreenPosition()` first multiplies `_projectionMatrix` and `_viewMatrix` to get `viewProjectionMatrix`.
2. It transforms the world position (with w=1.0) into clip space using `viewProjectionMatrix`.
3. It performs perspective division by dividing by the w-component (`clipSpacePosition[3]`).
4. It converts the resulting Normalized Device Coordinates (NDC) to pixel coordinates, applying a Y-axis inversion.

### Screen to World Ray Generation
1. `screenToWorldRay()` converts screen coordinates to NDC by inverting the viewport scaling.
2. It calculates the inverse of the combined view-projection matrix.
3. It transforms the NDC points for the near plane (Z=-1) and far plane (Z=1) into world space using the inverse matrix.
4. It performs perspective division on both points to get world coordinates.
5. The ray origin is the near point, and the direction is the normalized vector from the origin to the far point.

## Changing it
### Changing the Main Camera Logic
1. Modify the logic within `Camera.findMain(entities)` to change the priority order for selecting the main camera (e.g., prioritizing a camera with a specific tag over the first active one).
2. If the selection criteria change, ensure that the calling code relying on this function is updated to handle the new fallback behavior.

### Customizing Projection Behavior
1. To introduce a new projection type, add a new entry to `CameraType` enum.
2. Update `updateProjectionMatrix()` to include the logic for the new projection type, ensuring it correctly uses `mat4` functions.
3. Update `toJsonObject()` and `fromJson()` to handle serialization/deserialization of the new projection type parameter.

### Modifying World-to-Screen Mapping
1. Adjust the coordinate transformation logic within `worldToScreenPosition()` if the expected screen coordinate system (e.g., Y-axis direction) changes.
2. Verify that the Y-axis inversion logic (`-0.5 + 0.5`) remains correct relative to the viewport height.

## Contracts & pitfalls
- The `mainCamera` static property relies on `setMainCamera` being called correctly; if not, `findMain` dictates the selection logic.
- `updateProjectionMatrix()` must be called whenever `aspectRatio`, `fieldOfView`, `orthoSize`, `nearPlane`, or `farPlane` are modified for the matrices to be correct.
- `refreshMatrices()` must be called for cameras that draw to a texture, as only the main camera updates automatically via `update()`.
- `worldToScreenPosition` assumes the camera's matrices are up-to-date.
- `screenToWorldRay` relies on the inverse of the view-projection matrix being mathematically invertible; division by zero checks are present for w-components.

## Configuration
No configuration.
