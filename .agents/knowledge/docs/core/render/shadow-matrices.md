# ShadowMatrices (`src/core/render/shadow-matrices.ts`)

This file calculates the necessary projection and view matrices for rendering shadows from directional, spot, and point lights.

## Look here to
- How to calculate the orthographic projection matrix for a directional light, ensuring texel alignment.
- What the effective Field of View (FOV) is for a `SpotLight` when calculating its shadow matrix.
- How to get the six individual perspective matrices required for a `PointLight`'s shadow map.
- How to determine which cube face a light direction vector corresponds to for shadow sampling.

## Not here
- The definition or structure of `PointLight` or `SpotLight` instances ([entities/lights/point-light.md](/entities/lights/point-light.md), [entities/lights/spot-light.md](/entities/lights/spot-light.md)).
- The definition of `POINT_FACE_FOV_DEGREES` or `CUBE_FACES` ([./shadows.ts](/core/render/shadows.ts)).

## How it works
### Calculating Directional Shadow Matrix
1. Normalize the input `direction` vector to get `dir`.
2. Determine the `up` vector, defaulting to (0, 1, 0) unless the light direction is nearly vertical, in which case it defaults to (0, 0, 1).
3. Calculate the initial view matrix using `mat4.lookAt` centered around the light direction, relative to the world origin.
4. Calculate the orthographic projection matrix using `mat4.ortho`, setting the far plane using `ShadowMatrices.directionalDepthRange(distance)`.
5. Multiply the projection and view matrices to get the base matrix `m`.
6. Adjust the translation components (`m[12]`, `m[13]`, `m[14]`) by subtracting a rounded multiple of `step` based on the camera's position (`eye`) to snap shadow edges to texel boundaries.

### Calculating Spot Light Matrix
1. Retrieve the light's world position and normalized light direction.
2. Determine the target point by adding the light direction to the position.
3. Calculate the effective FOV using `ShadowMatrices.spotFov(light)`.
4. Create the perspective projection matrix using `mat4.perspective` with the calculated FOV and light range.
5. Create the view matrix using `mat4.lookAt` from the light position to the target.
6. Multiply the projection and view matrices.

### Calculating Point Light Matrices
1. Retrieve the light's world position.
2. Calculate a single perspective projection matrix using `mat4.perspective` based on `POINT_FACE_FOV_DEGREES` and light range.
3. Iterate over the six entries in `CUBE_FACES`.
4. For each face, calculate the target point and generate a view matrix using `mat4.lookAt`.
5. Return the array of six resulting matrices.

### Determining Cube Face
1. Take the absolute values of the input direction vector components ($|v_x|, |v_y|, |v_z|$).
2. Check if $|v_x|$ is the largest component; if so, return 0 if $v_x > 0$, else 1.
3. Otherwise, check if $|v_y|$ is the largest component; if so, return 2 if $v_y > 0$, else 3.
4. Otherwise, return 4 if $v_z > 0$, else 5.

## Changing it
### Adjusting Directional Shadow Snapping
1. Modify the `SHADOW_STEPS` constant if the desired shadow map resolution needs to change.
2. Adjust the calculation of `step` within `directional` if the relationship between `tileSize` and shadow steps needs modification.
3. Ensure that the `eye` position passed to `directional` is correctly synchronized with the camera's rendering loop.

### Changing Spot Light Range or FOV
1. Modify the logic within `ShadowMatrices.spotFov(light)` if the margin added to the cone angle needs adjustment.
2. Update the range calculation in `ShadowMatrices.spot(light)` if the minimum or maximum range values (0.05, 0.1) need to change.

## Contracts & pitfalls
- The `directional` function relies on the `eye` position being accurate for the texel snapping calculation; errors here cause shimmering.
- The `spot` function assumes `light.range` is a valid, positive distance for the far plane.
- The `cubeFaceFor` logic strictly relies on the input vector `v` being normalized for correct face determination.
- The `directional` function uses a fixed `SHADOW_STEPS` (32); changing this requires re-evaluating the snapping logic.

## Configuration
No configuration.
