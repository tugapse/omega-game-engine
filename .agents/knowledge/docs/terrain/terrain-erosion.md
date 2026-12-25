# Terrain Erosion Simulation (`src/terrain/terrain-erosion.ts`)

This file implements the hydraulic erosion simulation, modeling how water droplets move across a terrain to carve gullies and fill depressions within a specified brush area.

## Look here to
- How do I modify the parameters for water droplet movement (inertia, capacity, erosion rates)?
- Where is the logic to determine the starting points for the water drops inside the brush?
- How can I change the simulation depth or the maximum number of drops processed per call?
- What is the process for applying the calculated height changes back to the `TerrainGrid`?

## Not here
- The definition of the `TerrainGrid` structure itself ([./terrain-data.md](/src/terrain/terrain-data.md)).
- The definition of the `BrushSettings` or `TerrainBrush` logic ([./terrain-brush.md](/src/terrain/terrain-brush.md)).
- The overall system entry point or orchestration ([./index.md](/index.md)).

## How it works
### Simulating Erosion Drops
1. The system calculates the local simulation area (`W` x `H`) based on the brush radius and reach, creating padded arrays (`hs`, `has`, `dirty`) from the `TerrainGrid`.
2. For the specified number of `drops`, a starting point (`px`, `pz`) is randomly selected within the brush area, constrained by `TerrainBrush.falloff`.
3. For each drop, the simulation iterates up to `E.steps`:
    a. The current height and gradient are retrieved at the continuous point using `at(px, pz)` (bilinear interpolation).
    b. The droplet's velocity (`dx`, `dz`) is updated using inertia and the terrain gradient.
    c. The droplet moves to the next point (`nx`, `nz`), checking if it exceeds the reach.
    d. Sediment transfer is calculated: if the next height is higher (`dh > 0`), material is deposited using `deposit()`; otherwise, material is eroded using `take()` based on the `KERNEL` weights.
    e. Speed and water volume are updated based on gravity and evaporation.
4. After all drops, the system iterates over the `dirty` array, applying the accumulated height changes from `hs` back to the `TerrainGrid` using `grid.setVertexHeight()`.
5. The bounding box of changes is returned, and `TerrainBrush.touchAround()` is called on the grid.

## Changing it
### Adjusting Erosion Dynamics
1. Modify constants within the `EROSION` object (e.g., `erode`, `deposit`, `gravity`) to tune the simulation's physical behavior.
2. If the erosion kernel needs modification, update the `KERNEL` calculation logic, which relies on `EROSION.radius`.
3. If the simulation needs to handle more complex droplet paths, modify the velocity update logic inside the main drop loop.

### Changing Simulation Scope
1. To change the area of influence, modify `EROSION.radius` or adjust how `r` is calculated in `erode` (which uses `brush.radius` and `s`).
2. To limit the simulation to a specific number of drops, change the `drops` parameter passed to `erode` or modify `EROSION.maxDrops`.

## Contracts & pitfalls
- The simulation relies on the `TerrainGrid` providing valid height data (`grid.vertexHeight`) for the area being processed.
- The simulation operates on a copy of heights (`hs`) and writes back only at the end; intermediate state changes are not visible externally.
- The `KERNEL` calculation assumes a specific relationship between `EROSION.radius` and the grid resolution for accurate weighting.
- The `at` function requires four surrounding vertices to be defined (`h00`, `h10`, `h01`, `h11`) to return a valid result.

## Configuration
No configuration.
