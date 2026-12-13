# Terrain Shapes (`src/terrain/terrain-shapes.ts`)

This file provides specialized geometric modification tools for terrain, including creating terraces, stamping specific shapes (hill, crater, etc.), and laying straight ramps between two points.

## Look here to
- implement a new shape type for terrain stamping (e.g., 'pyramid')
- modify how the height change is calculated for a terrace brush
- change the falloff behavior or radius used in the `ramp` function
- adjust the parameters defining the `stampProfile` for existing shapes
- understand the flow for applying a terrain stamp to a `TerrainGrid`

## Not here
- The core terrain data structure and its methods: `TerrainGrid` ([./terrain-data.md]).
- The brush falloff calculation: `brushFalloff` ([./terrain-brush.md]).
- The logic for marking affected vertices: `touchAround` ([./terrain-brush.md]).

## How it works
### Applying a Terrace Brush
1. Iterate over grid cells within the bounding box determined by `around(grid, x, z, r)`.
2. For each cell, calculate the brush falloff factor `f` based on distance from the center.
3. If `f > 0`, calculate the pull factor based on `brush.strength` and `dt`.
4. Calculate the target height using `terraceHeight(h, step)` and apply the pull to determine `next`.
5. If `next` differs from the current height `h`, update the height using `grid.setVertexHeight(i, j, next)` and set `changed = true`.
6. If any change occurred, return the bounding box after calling `touchAround(grid, rect)`.

### Applying a Stamp
1. Iterate over grid cells within the bounding box determined by `around(grid, x, z, r)`.
2. For each cell, calculate the distance ratio `t` from the center of the stamp.
3. Determine the height modification `d` by calling `stampProfile(shape, t) * height`.
4. If `d` is non-zero, update the height using `grid.setVertexHeight(i, j, h + d)` and set `changed = true`.
5. If any change occurred, return the bounding box after calling `touchAround(grid, rect)`.

### Laying a Ramp
1. Calculate the bounding box (`i0`, `i1`, `j0`, `j1`) based on the distance `r` (derived from `width`) between points `a` and `b`.
2. Iterate over grid cells within this bounding box.
3. For each cell, calculate the normalized position `t` along the line segment between `a` and `b`.
4. Calculate the brush falloff factor `f` based on the perpendicular distance from the point to the line segment.
5. Calculate the target height `next` by interpolating between `a.h` and `b.h` along the segment, scaled by `f`.
6. If `next` differs from the current height `h`, update the height using `grid.setVertexHeight(i, j, next)` and set `changed = true`.
7. If any change occurred, return the bounding box after calling `touchAround(grid, rect)`.

## Changing it
### Adding a new Stamp Shape
1. Define a new constant or enum member for the shape type (e.g., `'pyramid'`).
2. Update the `StampShape` type definition in this file.
3. Implement the logic for the new shape within the `stampProfile` function's `switch` statement, ensuring it returns 0 when $t \ge 1$.
4. Test the new shape's integration with `stamp`.

### Modifying Terrace Step Behavior
1. Change the logic within `terraceHeight(h, step)` to alter how the height is calculated based on `step`.
2. If the change affects how the pull is applied, review the calculation of `pull` within the `terrace` function.
3. Ensure the interaction between `terraceHeight` and the `pull` factor remains consistent with the desired smoothing effect.

## Contracts & pitfalls
- The `ramp` function relies on `len2 > 0` to avoid division by zero when calculating `t`; this is handled by a ternary operator.
- `terrace` and `stamp` both rely on `grid.vertexHeight(i, j)` returning a defined height to proceed with modification.
- The `ramp` function's falloff calculation uses `hardness` which is expected to be a value between 0 and 1, similar to `brushFalloff`.
- The `stampProfile` function assumes that the input `t` (distance/radius) is non-negative.

## Configuration
No configuration.
