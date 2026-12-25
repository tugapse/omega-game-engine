# CubeViews (`reflections/cube-views.ts`)

This file defines the necessary matrices and utilities for generating the six distinct views required to construct a cubemap texture.

## Look here to
- How to generate the view matrix for a specific face of a cubemap.
- What the standard projection matrix used for all cubemap faces is.
- How to transform a face's view direction into a world-space orientation matrix.
- What the defined order of faces is for cubemap construction.

## Not here
- The definition of the face directions and up vectors: found in [core/render/shadows.md](/core/render/shadows.md).
- The underlying matrix math functions: provided by `gl-matrix`.

## How it works
### Calculating a Face View Matrix
1. `CubeViews.view(face, eye)` is called, taking a face index (0-5) and an eye position.
2. It retrieves the direction (`dir`) and up vector (`up`) for the specified `face` from `CUBE_FACES` imported from [core/render/shadows.md](/core/render/shadows.md).
3. `mat4.lookAt` is used to construct the view matrix using the `eye`, the calculated target (eye + dir), and the `up` vector.

### Converting Face View to World Matrix
1. `CubeViews.toWorld(face)` is called with a face index.
2. It first calls `CubeViews.view(face)` to get the face's view matrix.
3. This view matrix is converted to a 3x3 matrix (`mat3`) using `mat3.fromMat4`.
4. The final world matrix is calculated by transposing the resulting 3x3 matrix using `mat3.transpose`.

### Generating the Projection Matrix
1. `CubeViews.projection(near, far)` is called.
2. It returns a perspective projection matrix using `mat4.perspective` with a fixed vertical field of view of $\pi/2$ radians.

## Changing it
### Modifying the Cubemap Face Order
1. Update the order of faces within the `CUBE_FACES` array in [core/render/shadows.md](/core/render/shadows.md).
2. Update the `FACE_COUNT` constant if the number of faces changes.

### Changing the Projection Field of View
1. Modify the $\pi/2$ value passed to `mat4.perspective` inside `CubeViews.projection`.
2. Ensure any consuming code that relies on the fixed $\pi/2$ view angle is updated.

## Contracts & pitfalls
- The `view` method assumes the face index is between 0 and 5, corresponding to the order defined in `CUBE_FACES`.
- `toWorld` relies on the matrix math functions in `gl-matrix` behaving as expected for transposition and conversion.
- The projection matrix is hardcoded to use a $\pi/2$ field of view, which is necessary for cubemap geometry.

## Configuration
No configuration.
