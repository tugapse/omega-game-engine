# ShapePath (`src/sprites/shape-path.ts`)

This file defines geometric utilities for representing and manipulating the outline of a sprite shape using sequences of 2D points.

## Look here to
- How to generate a smooth curve outline from a set of control points.
- How to calculate the signed area enclosed by a set of shape points.
- How to remove sequential duplicate points from a path definition.
- What the `catmullRom` curve calculation uses for interpolation.

## Not here
- Sprite rendering logic: This file only computes the path geometry.
- Shape definition structure: The input `Point2` type is defined here, but the overall sprite structure is elsewhere.

## How it works
### Generating a smooth outline
1. Call `ShapePath.outline` with input `points`, `closed`, `smooth`, and optional `steps`.
2. `ShapePath.distinct` is called first to clean the input points.
3. If `smooth` is false or the cleaned point count is less than 3, the distinct points are returned directly.
4. If smooth, the code iterates over spans (number of segments), using `at(i)` to retrieve points, handling circularity if `closed` is true.
5. For each span, `ShapePath.catmullRom` is called `steps` times to generate curve points, which are pushed to `out`.
6. If `closed` is false, the final point from the last input point is appended to `out`.

### Calculating signed area
1. Call `ShapePath.area` with the input `points`.
2. The function iterates through the points, calculating the cross-product sum (`a[0] * b[1] - b[0] * a[1]`) for each edge defined by sequential points, wrapping around to the start point for the last edge.

### Cleaning duplicate points
1. Call `ShapePath.distinct` with input `points` and `closed`.
2. The function iterates through `points`, adding a point to `out` only if it is not identical (within $1e-6$ tolerance) to the last point in `out`.
3. If `closed` is true, it checks if the first and last points in `out` are coincident and removes the last point if they are.

## Changing it
### Adjusting curve smoothness or resolution
1. Modify the default `steps` value in `ShapePath.outline` if a different default resolution is required.
2. If the curve calculation needs modification, change the implementation of `ShapePath.catmullRom`.
3. Ensure that if `smooth` is false, the fallback logic correctly returns the distinct points without transformation.

## Contracts & pitfalls
- The `catmullRom` implementation assumes that the four points provided (`p0` through `p3`) define a valid segment for interpolation.
- The tolerance for point equality in `ShapePath.distinct` is fixed at $1e-6$; changing this affects path simplification.
- `ShapePath.area` relies on the input points forming a closed loop (the modulo operator handles the final edge).
- The `outline` method's behavior when `closed` is false requires manually appending the final point, which must be accounted for if the caller expects a fully closed path.

## Configuration
No configuration.
