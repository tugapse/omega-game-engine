# FaceCamera (`reflections/face-camera.ts`)

This file defines the `FaceCamera` class, which extends `Camera` and is specifically designed to render one face of a cubemap from a given viewpoint and range.

## Look here to
- How to set the view and projection matrices for a specific cubemap face.
- Where to modify the near and far clipping planes for face rendering.
- How to instantiate a camera configured for cubemap face capture.

## Not here
- General camera behavior or state management: handled by `Camera` ([entities/camera.md]).
- The logic for generating the view and projection matrices for cubemap faces: handled by `CubeViews` ([./cube-views.md]).

## How it works
### Setting the Face View
1. Call `aim(face, eye, range)` on an instance of `FaceCamera`.
2. `this.transform.setLocalPosition(eye[0], eye[1], eye[2])` sets the camera's position.
3. `this.transform.updateMatrices()` updates the camera's transformation.
4. `this.fieldOfView` is set to 90.
5. `this.nearPlane` is set to 0.05.
6. `this.farPlane` is set to `range`.
7. `this.view` is set using `CubeViews.view(face, eye)`.
8. `this.projection` is set using `CubeViews.projection(this.nearPlane, range)`.
9. Accessing `viewMatrix` or `projectionMatrix` returns the calculated matrices, falling back to the parent `Camera` implementation if they are null.

## Changing it
### Adjusting the default FOV or Near/Far Planes
1. Modify the hardcoded values for `this.fieldOfView`, `this.nearPlane`, or `this.farPlane` within the `aim` method.
2. If the change requires a different default, update the calling code that invokes `aim`.

## Contracts & pitfalls
- The `aim` method must be called before accessing `viewMatrix` or `projectionMatrix` to ensure the matrices are populated.
- The `view` and `projection` properties rely on `CubeViews` to correctly calculate the matrices based on the input `face` index.

## Configuration
No configuration.
