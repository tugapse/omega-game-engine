# Box Geometry Utilities (`src/core/spatial/box.ts`)

This file defines the structure and static methods for handling axis-aligned bounding boxes (`Box`) and determining their spatial relationship with a view frustum.

## Look here to
- How to grow an existing box to encompass a new box using `Boxes.include`.
- How to calculate the shortest distance from a point to a box using `Boxes.distance`.
- What the `Containment` enum values mean when testing a box against frustum planes.
- How to transform world-space frustum planes into model space using `Boxes.toModelSpace`.

## Not here
- The definition or usage of `gl-matrix` types like `mat4`.
- The specific implementation of frustum planes, which are passed into `Boxes.contained` as a `Float32Array`.

## How it works
### Growing a box
1. Call `Boxes.empty()` to get an initial box representing no bounds.
2. Call `Boxes.include(out, b)` where `out` is the box to be grown and `b` is the box to include.
3. The function iterates over the three dimensions (x, y, z) and updates the min/max coordinates of `out` to match the bounds of `b`.

### Calculating distance from point to box
1. Call `Boxes.distance(b, x, y, z)` providing the box `b` and the point coordinates.
2. The function calculates the distance along each axis by taking the maximum of the distance to the min bound, the distance to the max bound, or zero (if the point is inside the bound).
3. The final result is the square root of the sum of the squared differences along the three axes.

### Testing box containment against frustum planes
1. Call `Boxes.contained(planes, b)` providing the six frustum planes and the box `b`.
2. The function iterates over the 24 elements of the `planes` array in chunks of four (representing one plane).
3. It checks if the box is entirely outside any plane; if so, it immediately returns `Containment.Outside`.
4. If the box is not entirely outside, it checks if it is entirely inside all planes; if so, it returns `Containment.Inside`, otherwise it returns `Containment.Partly`.

### Transforming planes to model space
1. Call `Boxes.toModelSpace(planes, model, out)` providing world-space planes, the model matrix, and the output array.
2. The function iterates over the 24 elements of the input planes array in chunks of four.
3. For each plane, it performs a linear transformation using the components of the `model` matrix to calculate the corresponding plane coefficients in model space.

## Changing it
### Modifying box growth logic
1. Alter the loop inside `Boxes.include` to change how min/max coordinates are updated when incorporating a new box `b`.
2. Ensure the `out` parameter is correctly used as the mutable destination for the resulting box.

### Changing distance calculation metric
1. Modify `Boxes.distance` to use a different metric than Euclidean distance (e.g., Manhattan distance).
2. Update the final return statement to reflect the new distance calculation.

## Contracts & pitfalls
- The `Box` type must strictly adhere to the format: [min x, min y, min z, max x, max y, max z].
- `Boxes.contained` assumes the input `planes` array contains six planes, each represented by four coefficients (A, Q, C, D).
- `Boxes.toModelSpace` assumes the `model` matrix is a valid `mat4` structure compatible with `gl-matrix` operations.
- The `Containment.Partly` result in `Boxes.contained` is a heuristic; a box near a frustum corner might be marked `Partly` even if it is technically outside.

## Configuration
No configuration.
