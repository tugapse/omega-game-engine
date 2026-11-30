## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-erosion.ts** | [src/terrain/terrain-erosion.ts](/src/terrain/terrain-erosion.ts) |

This component implements hydraulic erosion simulation, modeling how water droplets move downhill across a terrain surface. It simulates the process of erosion—picking up earth where water speeds up and depositing it where it slows down—which results in the formation of gullies and the filling of hollows. The simulation is computationally optimized by working on a localized copy of the terrain heights around the brush area.

This module functions as a core terrain modification service, responsible for applying realistic geological simulation effects to the terrain data. It relies on the [TerrainGrid](/src/terrain/terrain-data.md) for accessing and modifying height data, and utilizes functions from [terrain-brush](/src/terrain/terrain-brush.md) to define the area of influence.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `EROSION` | Object | Configuration constants defining the physical parameters of the erosion simulation (e.g., inertia, capacity, gravity). |
| `erode` | Function | Executes the hydraulic erosion simulation for a specified area. It takes the terrain grid, brush parameters, number of drops, and a random function, returning the bounding box of modified vertices or null. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `erode` function simulates water flow by iterating over a specified number of drops. Each drop follows a path determined by local height gradients, using concepts like inertia and capacity to determine if it erodes material (taking from the terrain via the `KERNEL`) or deposits it. The simulation uses a localized height map copy (`hs`) to ensure changes are written back atomically after all drops are processed. The `KERNEL` constant pre-calculates a weighted influence kernel based on `EROSION.radius`.
- **Side Effects:** Mutates the external state of the `TerrainGrid` by calling `grid.setVertexHeight` for all affected vertices and calls `touchAround` on the grid to update neighboring data structures.
- **Error Handling:** The simulation breaks early if a water drop path becomes invalid (e.g., if the next point is undefined) or if the drop moves outside the defined reach radius. The main function returns `null` if no vertices were marked as dirty during the simulation.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` (built-in)
- **Internal:** [terrain-brush](/src/terrain/terrain-brush.md), [terrain-data](/src/terrain/terrain-data.md)