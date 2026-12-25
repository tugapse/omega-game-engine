# PlaneShapes (`src/physics/rapier2d/plane-shapes.ts`)

This file converts 3D physics shapes into their 2D equivalents suitable for Rapier2D collision detection.

## Look here to
- How to convert a 3D `ColliderShape` into a `Rapier2D.ColliderDesc` for 2D physics.
- What the `PlaneShapes.flatten` method does when processing 3D points.
- Where to find the specific 2D representation for a 'heightfield' shape.
- How to handle degenerate convex hull points during shape conversion.

## Not here
- The definition of `ColliderShape` or its various `type` fields (see `../physics-backend`).
- The implementation details of `Rapier2D.ColliderDesc` constructors (see `@dimforge/rapier2d-compat`).

## How it works
### Converting a ColliderShape to a 2D ColliderDesc
1. The `PlaneShapes.desc` method receives a `ColliderShape` and the Rapier2D type (`R`).
2. It uses a `switch` statement on `shape.type` to determine the conversion logic.
3. For 'sphere', 'box', 'capsule', and 'cylinder', it calls the corresponding `ColliderDesc` constructor with derived parameters.
4. For 'convexHull', it calls `PlaneShapes.flatten` on `shape.points` and passes the result to `ColliderDesc.convexHull`, throwing an error if the result is null.
5. For 'trimesh', it calls `PlaneShapes.flatten` on `shape.vertices` and uses `shape.indices` to create the `ColliderDesc.trimesh`.
6. For 'heightfield', it calculates the middle row (`j = Math.floor(rows / 2)`) and constructs a 1D profile array (`line`) from the `heights` array, then returns `ColliderDesc.heightfield`.

### Flattening 3D Points to 2D
1. The `PlaneShapes.flatten` method iterates over the input `points` array (expected to be 3D: x, y, z).
2. It constructs a `Float32Array` of double the expected size (since 3D points become 2D points).
3. It copies the x and y coordinates from every three consecutive elements of the input into the output array.

## Changing it
### Adjusting the 'cylinder' to 2D representation
1. Modify the `case 'cylinder'` block within `PlaneShapes.desc`.
2. Change the arguments passed to `ColliderDesc.cuboid` to reflect the desired 2D projection (e.g., swapping radius and halfHeight).
3. Ensure the input `shape.radius` and `shape.halfHeight` are correctly interpreted in the new 2D context.

### Changing the 'heightfield' profile calculation
1. Modify the calculation of the middle row index `j` in `PlaneShapes.desc` for the 'heightfield' case.
2. Adjust the loop bounds or indexing when constructing the `line` array based on the new desired profile extraction logic.

## Contracts & pitfalls
- The `PlaneShapes.flatten` method assumes input `points` are structured as triplets (x, y, z). If points are not in sets of three, the output array size calculation will be incorrect.
- The 'convexHull' conversion will throw an error if `ColliderDesc.convexHull` returns a falsy value, indicating degenerate input points.
- The 'heightfield' conversion relies on the assumption that the middle row index `j` correctly represents the ground profile when `rows` is odd or even.

## Configuration
No configuration.
