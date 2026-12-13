# Camera (`src/entities/camera.ts`)

This file defines the `Camera` entity, which manages the view and projection matrices necessary for rendering the 3D scene, and provides utilities for coordinate space transformations.

## Look here to
- How do I change the default projection type (Perspective vs Orthographic)?
- Where is the logic to find the primary camera for the scene?
- How can I convert a 2D screen coordinate back into a 3D world ray for picking?
- What parameters control the clipping planes and field of view for the camera?
- How should I update the camera matrices when the viewport size changes?

## Not here
- The definition of `SceneEntity` or its base methods: See [./entity.md](/src/entities/entity.md).
- The definition of `Transform` used by the camera: See [core/transform.md](/src/core/transform.md).
- The enumeration of entity types: See [enums/entity-type.enum.md](/src/enums/entity-type.enum.md).
- The structure for serializing/deserializing entity state: See [interfaces/json-serialized-data.ts](/src/interfaces/json-serialized-data.ts).

## How it works
### Finding the Main Camera
1. Call `Camera.findMain(entities)` with the scene's entities.
2. Iterate through entities, collecting all active `Camera` instances.
3. Return the first camera where `isMain` is true.
4. If none is found, return the first active camera that does not have a `targetTexture`.
5. If still none is found, return `null`.

### Camera Initialization and Update
1. When `initialize()` is called, `updateProjectionMatrix()` is called first.
2. Then, `updateViewMatrix()` is called.
3. Finally, `super.initialize()` is called.
4. In `update(ellapsed)`, `updateViewMatrix()` is called, followed by `super.update(ellapsed)`.

### Projection Matrix Calculation
1. Check `cameraType`:
    - If `CameraType.PERSPECTIVE`, use `mat4.perspective` with `fieldOfView`, `aspectRatio`, `nearPlane`, and `farPlane`.
    - If `CameraType.ORTHOGRAPHIC`, calculate `orthoLeft`, `orthoRight`, `orthoBottom`, `orthoTop` based on `orthoSize` and `aspectRatio`, then use `mat4.ortho`.

### View Matrix Calculation
1. Retrieve `cameraPosition` from `this.transform.worldPosition`.
2. Calculate `lookAtTarget` by adding `this.transform.forward` to `cameraPosition`.
3. Use `this.transform.up` as the up vector.
4. Call `mat4.lookAt` using the position, target, and up vector to compute `_viewMatrix`.

### World to Screen Position Conversion
1. Create a combined `viewProjectionMatrix` by multiplying `_projectionMatrix` and `_viewMatrix`.
2. Transform the world position (converted to a `vec4` with $w=1$) using the combined matrix to get `clipSpacePosition`.
3. Perform perspective division by dividing $x, y, z$ by $w$ (`clipSpacePosition[3]`).
4. Convert the resulting Normalized Device Coordinates (NDC) to screen pixels, applying Y-axis inversion.

### Screen to World Ray Conversion
1. Convert screen coordinates to NDC by applying inverse scaling/offset.
2. Create the combined `viewProjectionMatrix`.
3. Calculate the `inverseViewProjectionMatrix`.
4. Transform NDC points for the near plane ($z=-1$) and far plane ($z=1$) using the inverse matrix.
5. Perform perspective division on both resulting world points.
6. The ray origin is the near point in world space, and the direction is the normalized vector from origin to far point.

## Changing it
### Changing Default Camera Behavior
1. Modify the default values in the constructor or class properties (e.g., change `fieldOfView` or `cameraType`).
2. If changing the default `isMain` status, ensure `Camera.findMain` logic is reviewed to see if the new default breaks expected scene setup.

### Implementing Custom Matrix Updates
1. If a camera needs to update its matrices outside of the standard `update()` loop (e.g., when only the projection changes), call `refreshMatrices()`.
2. If only the view matrix needs updating (e.g., only position changes), call `updateViewMatrix()`.

## Contracts & pitfalls
- The `mainCamera` static property relies on `setMainCamera` being called correctly to establish a single source of truth for the primary camera.
- `worldToScreenPosition` assumes the camera's matrices (`_projectionMatrix`, `_viewMatrix`) are up-to-date via `initialize()` or `refreshMatrices()`.
- `screenToWorldRay` relies on the camera's matrices being correct, as it requires inverting the combined matrix.
- The Y-axis inversion in `worldToScreenPosition` (`-0.5 + 0.5`) is specific to the expected screen coordinate system convention.

## Configuration
No configuration.
