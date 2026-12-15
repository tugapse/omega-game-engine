# Terrain Shapes (`src/terrain/terrain-shapes.ts`)

This file provides geometric shaping tools for terrain modification, including straight ramps, terracing functions, and various stamp profiles (hill, crater, plateau, volcano).

## Look here to
- How to implement a straight ramp between two defined points in terrain space.
- Where to find the `terraceHeight` calculation logic for creating stepped terrain.
- How to apply a specific shape (e.g., 'crater') using the `stamp` function.
- What the `RampEnd` interface requires when defining ramp start and end points.
- How to determine the grid area affected by any of the shaping operations.

## Not here
- The core terrain data structure or its settings are defined in ([./terrain-data.md](/src/terrain/terrain-data.md)).
- The specific brush falloff calculation is imported from ([./terrain-brush.md](/src/terrain/terrain-brush.md)).
- The `TerrainBehaviour` world-space versions of these shapes are located elsewhere.

## How it works
### Applying a Terrace Modification
1. Determine the bounding box using `around(grid, x, z, r)` based on the brush radius.
2. Iterate over all grid indices (i, j) within the bounding box.
3. For each point, calculate the falloff factor `f` using `brushFalloff`.
4. If `f > 0`, calculate the target height using `terraceHeight(h, step)` and apply the pull factor derived from `brush.strength` and `dt`.
5. If the height changes, update `grid.setVertexHeight(i, j, next)` and mark `changed = true`.
6. If changes occurred, update the affected area using `touchAround(grid, rect)` and return the `VertexRect`.

### Applying a Stamp Modification
1. Determine the bounding box using `around(grid, x, z, r)` based on the stamp radius.
2. Iterate over all grid indices (i, j) within the bounding box.
3. For each point, calculate the normalized distance `t` from the center and determine the height multiplier using `stampProfile(shape, t)`.
4. Calculate the height delta `d = stampProfile(...) * height`.
5. If `d` is non-zero, update `grid.setVertexHeight(i, j, h + d)` and mark `changed = true`.
6. If changes occurred, update the affected area using `touchAround(grid, rect)` and return the `VertexRect`.

### Laying a Straight Ramp
1. Calculate the grid indices bounding box based on the ramp width and endpoints `a` and `b`.
2. Iterate over all grid indices (i, j) within the bounding box.
3. For each point, calculate the normalized position `t` along the line segment between `a` and `b`.
4. Calculate the falloff factor `f` using `brushFalloff` based on the distance to the line segment.
5. Calculate the target height using the linear interpolation: `a.h + (b.h - a.h) * t - h`.
6. If the height changes, update `grid.setVertexHeight(i, j, next)` and mark `changed = true`.
7. If changes occurred, update the affected area using `touchAround(grid, rect)` and return the `VertexRect`.

## Changing it
### Modifying Terrace Step Behavior
1. Adjust the logic within `terraceHeight(h, step)` to change how the height is stepped (e.g., changing the `smoothstep` parameters).
2. If the desired behavior requires different falloff or strength application, modify the loop body inside `terrace(...)`.
3. Ensure that the `step` parameter passed to `terrace` is consistent with the desired terrain scale.

### Altering Stamp Profiles
1. Modify the mathematical formulas within `stampProfile(shape, t)` for the specific `StampShape` (e.g., changing the exponent in the 'volcano' calculation).
2. If a new shape is needed, add a new case to the `switch` statement in `stampProfile` and define its profile logic.
3. Ensure the new shape is correctly typed within `StampShape`.

### Adjusting Ramp Influence
1. Modify the calculation of the falloff factor `f` inside `ramp(...)` if the influence should be based on distance to the line segment differently.
2. Change the interpolation formula `a.h + (b.h - a.h) * t - h` if the height transition should not be purely linear between endpoints.

## Contracts & pitfalls
- The `terrace` function relies on `dt` being provided, which suggests it is intended for simulation steps.
- The `ramp` function assumes `len2 > 0` to avoid division by zero; the check `len2 > 0 ? ... : 0` handles this, but zero-length ramps will result in no movement.
- The `stamp` function relies on `Math.hypot(i * s - x, j * s - z) / r` being the correct normalized distance `t` for `stampProfile`.
- All functions return a `VertexRect` or `null`; consumers must handle the `null` case to avoid calling `touchAround` on an invalid rect.

## Configuration
No configuration.
