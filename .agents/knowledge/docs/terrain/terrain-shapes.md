# TerrainShaping (`src/terrain/terrain-shapes.ts`)

This file provides static methods for applying complex, non-brush-based modifications to the terrain grid, including terraces, stamps (hill, crater, etc.), and straight ramps between two points.

## Look here to
- How to implement a new stamp shape profile (e.g., 'spike')?
- Where is the logic for calculating the height change for a terrace step?
- How to modify the ramp effect between two specific points?
- What are the parameters controlling the falloff for stamps and ramps?

## Not here
- The definition of `BrushSettings` or `TerrainBrush` functionality ([./terrain-brush.md]).
- The core data structure for the terrain grid ([./terrain-data.md]).
- The implementation of the smoothing function ([../core/smooth.md]).

## How it works
### Applying a Terrace Modification
1. Iterate over grid cells within the radius defined by `TerrainShaping.around`.
2. For each cell, calculate the falloff factor `f` using `TerrainBrush.falloff`.
3. Calculate the pull factor based on `brush.strength` and `dt`.
4. Determine the target height using `TerrainShaping.terraceHeight(h, step)`.
5. Update the height if the calculated `next` height differs from the current height `h`.
6. If any change occurred, call `TerrainBrush.touchAround` on the affected `VertexRect`.

### Applying a Stamp Modification
1. Iterate over grid cells within the radius defined by `TerrainShaping.around`.
2. For each cell, calculate the normalized distance `t` from the center.
3. Determine the height multiplier using `TerrainShaping.stampProfile(shape, t)`.
4. Calculate the height change `d` by multiplying the multiplier by the input `height`.
5. Update the vertex height if `d` is non-zero.
6. If any change occurred, call `TerrainBrush.touchAround` on the affected `VertexRect`.

### Lays a Straight Ramp
1. Determine the bounding box indices (`i0`, `j0`, `i1`, `j1`) based on the ramp width and grid size.
2. Iterate over the bounding box cells.
3. Calculate the normalized position `t` along the line segment between points `a` and `b`.
4. Calculate the falloff factor `f` based on the distance to the line segment.
5. Determine the target height `next` based on linear interpolation between `a.h` and `b.h`, modulated by `f`.
6. Update the height if `next` differs from the current height `h`.
7. If any change occurred, call `TerrainBrush.touchAround` on the affected `VertexRect`.

## Changing it
### Modifying a Stamp Profile
1. Update the `StampShape` type union if adding a new shape.
2. Implement the new shape logic within `TerrainShaping.stampProfile` using `switch` statement.
3. Ensure the new shape logic respects the input range `t` (0 to 1).

### Adjusting Terrace Step Calculation
1. Modify the calculation within `TerrainShaping.terraceHeight` to change how `q` is floored or how the `Smooth.step` is applied.
2. This change affects how `TerrainShaping.terrace` calculates the target height.

### Changing Ramp Falloff Behavior
1. Modify the calculation of `f` inside `TerrainShaping.ramp` to use a different distance metric or hardness application.
2. This requires understanding how `TerrainBrush.falloff` is used in conjunction with the calculated distance.

## Contracts & pitfalls
- `terrace` and `stamp` rely on `TerrainShaping.around` correctly calculating the grid indices based on world coordinates (`x`, `z`) and radius (`r`).
- The ramp calculation assumes `len2 > 0` to avoid division by zero; the code handles this by setting `t=0`.
- The `stampProfile` behavior for `t >= 1` is strictly defined as returning 0.
- `TerrainShaping.terrace` uses `dt` in its pull calculation, implying it is intended for simulation steps.

## Configuration
No configuration.
