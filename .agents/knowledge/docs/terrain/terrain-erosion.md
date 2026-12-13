# Terrain Erosion (`src/terrain/terrain-erosion.ts`)

This file implements hydraulic erosion simulation, modeling how water droplets move across terrain to cut gullies and fill hollows based on terrain height differences.

## Look here to
- How to adjust the physical parameters of water droplet erosion (e.g., `inertia`, `capacity`, `gravity`).
- Implement a new erosion effect by modifying the `EROSION` constants or the core logic within `erode`.
- Determine the area of terrain affected by an erosion pass given a brush and drop count.
- Understand the process of applying height changes back to the `TerrainGrid` after simulation.

## Not here
- The definition of the terrain data structure itself: `TerrainGrid` ([./terrain-data.md](/src/terrain/terrain-data.md)).
- The brush shape and falloff calculation: `brushFalloff` and `BrushSettings` ([./terrain-brush.md](/src/terrain/terrain-brush.md)).
- The mechanism for ensuring terrain stability around the modified area: `touchAround` ([./terrain-brush.md](/src/terrain/terrain-brush.md)).

## How it works
### Hydraulic Erosion Simulation Flow
1. Initialization: The function calculates the necessary padded buffer size (`W`, `H`) around the brush area based on `EROSION.radius` and the grid resolution.
2. Data Copying: Heights from the `TerrainGrid` are copied into local arrays (`hs`, `has`, `dirty`) for isolated modification.
3. Drop Iteration: The code loops `drops` times, simulating each water droplet.
4. Drop Start: For each drop, a starting position (`px`, `pz`) is randomly chosen within the brush area, constrained by `brushFalloff`.
5. Droplet Path Simulation: The droplet follows a path for up to `E.steps`:
    a. Calculate local terrain height (`here.h`) and gradient (`here.gx`, `here.gz`) at the current position using bilinear interpolation (`at`).
    b. Update velocity (`dx`, `dz`) using inertia and current gradient.
    c. Determine the next point (`nx`, `nz`) and its height (`next.h`).
    d. Calculate capacity based on height difference (`dh`) and droplet properties.
    e. **Erosion/Deposition Decision**:
        - If sediment exceeds capacity or terrain is rising (`dh > 0`), sediment is deposited using `deposit` (spreading material based on bilinear weights).
        - Otherwise, material is eroded using `take` (removing material based on the `KERNEL` weights).
    f. Update speed (accounting for gravity) and water level (accounting for evaporation).
6. Result Application: After all drops, the local height changes in `hs` are written back to the `TerrainGrid` using `grid.setVertexHeight` for all marked dirty vertices.
7. Output: A `VertexRect` defining the bounds of changes is returned, which is then processed by `touchAround`.

## Changing it
### Tuning Erosion Physics
1. Modify values within the `EROSION` object (e.g., changing `E.gravity` or `E.inertia`).
2. If the change requires a different kernel shape, update the `KERNEL` calculation logic, ensuring the new kernel sums to 1.
3. If the simulation needs to stop earlier or later, adjust `E.steps` or the break conditions inside the droplet loop.

### Altering Erosion Kernel Influence
1. Modify the `KERNEL` calculation loop to change the spatial influence or weighting of the erosion kernel.
2. If the kernel needs to be non-uniform, adjust how `w` is calculated within the `KERNEL` IIFE.
3. Ensure that any modification to the kernel maintains the property that the sum of weights equals 1.

## Contracts & pitfalls
- The simulation operates on a copy of heights; changes are only committed to `TerrainGrid` at the end of the `erode` function.
- The `KERNEL` is fixed based on `EROSION.radius` and must be recalculated if `EROSION.radius` is changed.
- The droplet simulation relies on `brushFalloff` to determine if a starting point is valid; if `brushFalloff` changes its output behavior, the initial drop placement will change.
- The `at` function assumes that all four surrounding vertices required for bilinear interpolation are defined (`h00`, `h10`, `h01`, `h11` must not be `undefined`).

## Configuration
No configuration.
