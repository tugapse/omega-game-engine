# Terrain Erosion Simulation (`src/terrain/terrain-erosion.ts`)

This file implements the hydraulic erosion simulation, modeling how water droplets move across terrain to carve gullies and fill depressions within a specified brush area.

## Look here to
- How do I modify the simulation parameters like `inertia` or `capacity` for erosion?
- Where is the logic for simulating a single water droplet's path through the terrain?
- How can I change the area of influence for erosion, specifically the `radius` or `maxDrops`?
- What is the process for writing the modified heights back to the `TerrainGrid`?

## Not here
- The definition of the terrain data structure itself: `TerrainGrid` ([./terrain-data.md](/src/terrain/terrain-data.md)).
- The brush shape and falloff calculation: `brushFalloff` and `BrushSettings` ([./terrain-brush.md](/src/terrain/terrain-brush.md)).
- The bounding box expansion logic after erosion: `touchAround` ([./terrain-brush.md](/src/terrain/terrain-brush.md)).

## How it works
### Simulating Erosion Drops
1. The function `erode` initializes a padded simulation area (`hs`, `has`, `dirty`) around the brush center (`cx`, `cz`) based on `EROSION.radius`.
2. It iterates `drops` times, where each iteration simulates one water droplet.
3. For each drop, a starting point (`px`, `pz`) is determined randomly within the brush area, constrained by `brushFalloff`.
4. The simulation proceeds in steps (up to `E.steps`):
    a. The current height and gradient are retrieved at the continuous point (`px`, `pz`) using `at`.
    b. The droplet's velocity (`dx`, `dz`) is updated using inertia and the terrain gradient.
    c. The next point (`nx`, `nz`) is calculated, and if it exceeds the reach, the step breaks.
    d. The capacity is checked against the height difference (`dh`) between the current and next point.
    e. If sediment needs to be deposited (capacity exceeded or uphill), `deposit` is called, modifying heights in the local array (`hs`) and marking vertices as dirty.
    f. If sediment needs to be eroded (capacity not met or downhill), `take` is called, removing sediment based on the `KERNEL` weights.
    g. Speed and water volume are updated based on gravity and evaporation.
5. After all drops, the function iterates over the `dirty` array, calling `grid.setVertexHeight` for every changed vertex, and determines the bounding box (`rect`).
6. The bounding box is passed to `touchAround` before being returned.

## Changing it
### Adjusting Erosion Intensity
1. Modify the constants within the `EROSION` object (e.g., change `erode` or `deposit` values).
2. If the change affects the simulation physics, ensure `E.steps` is adequate to observe the effect.
3. Test the change by calling `erode` with a small number of drops to verify the immediate height changes.

### Changing the Erosion Kernel Shape
1. Modify the calculation within the `KERNEL` IIFE to alter the influence radius or weighting function.
2. Recalculate the `KERNEL` array to ensure the weights still sum correctly (though the current logic handles normalization).
3. Verify that the `take` function correctly applies the new weights when called within the main loop.

## Contracts & pitfalls
- The simulation relies on `TerrainGrid` providing valid height data for the initial area; if `grid.vertexHeight` returns `undefined` for any required neighbor, the simulation for that drop breaks early.
- The simulation uses a local, padded copy of heights (`hs`) which is only written back to the main `grid` at the end via `grid.setVertexHeight`.
- The `KERNEL` is static and pre-calculated based on `EROSION.radius`; changing `EROSION.radius` requires recalculating `KERNEL`.
- The droplet simulation stops if the droplet moves outside the `reachV` boundary, which is defined relative to the brush radius.

## Configuration
No configuration.
