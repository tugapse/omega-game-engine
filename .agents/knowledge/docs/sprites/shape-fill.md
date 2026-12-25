# ShapeFill (`src/sprites/shape-fill.ts`)

This file provides static methods for performing geometric operations on polygons, specifically triangulating a closed outline using the ear clipping algorithm.

## Look here to
- How to triangulate a set of points defining a polygon.
- Determine if a specific triangle formed by three vertices is a valid "ear" within the polygon.
- Check if a point lies inside a triangle defined by three vertices.
- Understand the winding order requirement for the resulting triangle indices.

## Not here
- The definition of `Point2` or `ShapePath` structures.
- The calculation of the polygon area, which is handled by `ShapePath.area`.

## How it works
### Triangulating a polygon
1. The `triangulate` method receives an array of `points`.
2. It checks if the point count is less than 3; if so, it returns an empty array.
3. It initializes a `ring` array containing indices $0$ to $n-1$.
4. It checks the polygon's winding order using `ShapePath.area(points)` and reverses the `ring` if the area is negative (ensuring anticlockwise order).
5. The algorithm iteratively searches for an "ear" within the `ring` until fewer than 3 vertices remain or no ears can be found.
6. For each potential triangle $(a, b, c)$, `isEar` is called to validate it. If valid, the triangle indices are added to the output, and vertex $b$ is removed from the `ring`.
7. If the loop terminates with exactly 3 vertices remaining and they form a positive cross product, that final triangle is added to the output.

## Changing it
### Adjusting the triangulation termination condition
1. Modify the loop condition in `triangulate` if the maximum iteration count (`n * n`) needs to change.
2. If the final triangle check needs modification, adjust the condition `ShapeFill.cross(points[ring[0]], points[ring[1]], points[ring[2]]) > 0`.

## Contracts & pitfalls
- The `triangulate` method assumes the input `points` define a simple polygon, although it attempts to handle self-crossing by filling "as far as it goes."
- The `isEar` check relies on `ShapeFill.cross` returning a value greater than $1e-12$ to confirm non-collinearity of the potential ear vertices.
- The `inside` check assumes the triangle $(a, b, c)$ is oriented such that all cross products for the test point $p$ are non-negative.

## Configuration
No configuration.
