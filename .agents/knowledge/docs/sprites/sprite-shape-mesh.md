# SpriteShapeMesh (`src/sprites/sprite-shape-mesh.ts`)

This file is responsible for generating `MeshData` structures representing the geometric shape of a sprite, supporting both filled interiors and drawn outlines/edges.

## Look here to
- How to generate the `MeshData` for a filled sprite shape using `SpriteShapeMesh.build`.
- What parameters control the edge strip width and length when generating a sprite shape.
- How to generate a simple collider geometry from a sprite outline using `SpriteShapeMesh.collider`.
- How the internal `oriented` method ensures the path is ordered correctly (anticlockwise for closed shapes).

## Not here
- The definition of `MeshData` itself: located in [core/mesh.md](/core/mesh.md).
- The triangulation logic for filling shapes: handled by `ShapeFill.triangulate`.
- The specific path processing logic: handled by `ShapePath.distinct` and `ShapePath.area`.

## How it works
### Building a filled and/or edged sprite mesh
1. Call `SpriteShapeMesh.build(outline, look)` with the shape outline and `SpriteShapeLook` configuration.
2. `SpriteShapeMesh.oriented` is called to process the `outline` into a correctly ordered `path`.
3. If `look.closed` and `look.fill` are true and `path.length >= 3`, the interior is generated: vertices, normals (`FILL_NORMAL`), and UVs are populated, and indices are generated via `ShapeFill.triangulate(path)`.
4. If `look.edgeWidth > 0`, `SpriteShapeMesh.strip` is called to generate the edge geometry, appending to the existing vertices, normals, and indices.
5. A new `MeshData` instance is created and returned, with `providedNormals` set to true.

### Generating a collider geometry
1. Call `SpriteShapeMesh.collider(outline, closed, width)`.
2. `SpriteShapeMesh.oriented` processes the `outline` into a `path`.
3. If the shape is closed and has enough points, the interior is generated using `ShapeFill.triangulate(path)`.
4. Otherwise (open or insufficient points), `SpriteShapeMesh.strip` is called to generate a strip geometry, using `Math.max(width, 0.1)` as the width.
5. The resulting vertices (flattened) and indices are returned.

### Generating the outline path
1. `SpriteShapeMesh.oriented` calls `ShapePath.distinct(outline, closed)` to get a distinct path.
2. If the shape is closed and `ShapePath.area(path) < 0`, the path is reversed to ensure anticlockwise winding.

### Generating the edge strip
1. `SpriteShapeMesh.strip` iterates over the path points, calculating the outward normal direction using `SpriteShapeMesh.miter`.
2. For each point, two vertices are pushed (one offset by the calculated normal, one offset in the opposite direction).
3. UVs are calculated based on the cumulative distance (`travelled`) along the path divided by `repeat` (which defaults to `length` or `width`).
4. Indices are generated to form quads representing the strip segments.

## Changing it
### Adjusting edge strip generation parameters
1. Modify the logic within `SpriteShapeMesh.strip` to change how `side` is calculated or how `repeat` is determined.
2. Ensure that if `length` is zero, the fallback to `width` in `SpriteShapeMesh.strip` remains correct.

### Modifying the miter calculation for sharper corners
1. Adjust the logic inside `SpriteShapeMesh.miter` to change how the two adjacent normals (`n1`, `n2`) are combined or scaled (`k` factor).
2. Verify that the fallback logic when `n1` or `n2` is null still correctly returns the available normal.

## Contracts & pitfalls
- The `SpriteShapeMesh.oriented` method assumes that if `closed` is true, the winding order must be checked via `ShapePath.area` to enforce anticlockwise orientation.
- The `SpriteShapeMesh.strip` method relies on `path[i % n]` for wrapping, which is correct for closed loops but must be handled carefully for open paths.
- The UV mapping in `SpriteShapeMesh.strip` assumes the edge image repeats based on the path length (`travelled / repeat`).
- The `miter` function uses a specific formula involving the dot product to determine the scaling factor `k`, which limits how sharp the resulting corner can be (capped at 2).

## Configuration
No configuration.
