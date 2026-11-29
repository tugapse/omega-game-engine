## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-erosion.ts** | [src/terrain/terrain-erosion.ts](/src/terrain/terrain-erosion.ts) |

This component implements hydraulic erosion simulation, modeling how water droplets move across a terrain surface. It simulates the process where water gains energy by flowing downhill, eroding material where it speeds up, and depositing it where it slows down, which results in the formation of gullies and the filling of hollows.

This module functions as a core terrain modification service. It takes a [TerrainGrid](/src/terrain/terrain-data.md) and applies erosion effects defined by the `EROSION` constants, utilizing brush parameters from [BrushSettings](/src/terrain/terrain-brush.md) to localize the effect. The resulting height changes are written back to the grid, potentially affecting neighboring areas managed by [touchAround](/src/terrain/terrain-brush.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `EROSION` | Object | Configuration constants defining the physical parameters of the erosion simulation (e.g., inertia, capacity, gravity). |
| `erode` | Function | Executes the hydraulic erosion simulation for a specified area. It simulates `drops` of water starting near the brush center, calculates material transport based on local slope and capacity, and returns a `VertexRect` defining the affected area, or `null` if no changes occurred. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The simulation iterates over a set number of water drops (`E.steps`). For each drop, it calculates the next position based on inertia and the local gradient derived from bilinear interpolation (`at`). Material is either deposited (`deposit`) or taken (`take`) from the surrounding vertices based on whether the water's capacity is exceeded or if the terrain is rising. A kernel (`KERNEL`) based on `EROSION.radius` is used to define the influence area for material removal. The process operates on a temporary, padded copy of the terrain heights (`hs`) to ensure atomic updates.
- **Side Effects:** Mutates the external state of the `TerrainGrid` by calling `grid.setVertexHeight` for all vertices marked as `dirty`. It also calls `touchAround` on the grid to propagate changes to adjacent terrain features.
- **Error Handling:** The simulation breaks early if a water drop falls outside the calculated reach (`reachV`) or if the necessary height data for interpolation (`get`) is undefined.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` (used for trigonometric and mathematical functions).
- **Internal:** [./terrain-brush](/src/terrain/terrain-brush.md), [./terrain-data](/src/terrain/terrain-data.md).