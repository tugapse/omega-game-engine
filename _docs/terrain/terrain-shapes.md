## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-shapes.ts** | [src/terrain/terrain-shapes.ts](/src/terrain/terrain-shapes.ts) |

This component provides specialized geometric shaping tools for manipulating terrain data beyond basic brush strokes. It implements functions for creating smooth ramps between two points, generating terraced slopes, and applying various predefined stamp shapes (like hills, craters, and volcanoes) onto the terrain grid. These tools allow for complex, targeted modifications to the global vertices of the terrain mesh.

This file functions as a specialized utility layer within the terrain manipulation service. It relies on core terrain data structures provided by [TerrainGrid](/src/terrain/terrain-data.md) and brush mechanics from [terrain-brush.ts](/src/terrain/terrain-brush.md) to perform height modifications. The resulting changes are reported back as vertex rectangles.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `terraceHeight` | Function | Calculates the terraced height for a given height `h` based on a fixed `step` distance. |
| `terrace` | Function | Applies a terracing effect to the terrain at a specific point, moving heights towards flat steps. Returns the affected vertex rectangle or null. |
| `stampProfile` | Function | Calculates the normalized height profile (0 to 1) for a given stamp shape (`hill`, `crater`, `plateau`, `volcano`) at a normalized distance `t`. |
| `stamp` | Function | Applies a specific stamp shape (hill, crater, etc.) of a given `height` and `radius` onto the terrain at coordinates (x, z). Returns the affected vertex rectangle or null. |
| `RampEnd` | Interface | Defines a point in terrain space, including its world coordinates (x, z) and height (h). |
| `ramp` | Function | Lays a straight ramp between two defined points (`a` and `b`) across the terrain, affecting vertices within a specified `width` and `hardness`. Returns the affected vertex rectangle or null. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The functions utilize geometric calculations (distance, interpolation, trigonometric functions) to determine the target height for each affected vertex. `terrace` iteratively pulls vertex heights towards a stepped profile, while `stamp` applies a profile derived from `stampProfile` based on radial distance. `ramp` uses linear interpolation along the line segment defined by the two endpoints.
- **Side Effects:** Mutates the external state of the `TerrainGrid` by calling `grid.setVertexHeight(i, j, next)` for every modified vertex. It also calls `touchAround(grid, rect)` to update boundary information.
- **Error Handling:** Functions return `null` if no vertices are modified (e.g., if the brush/stamp falls outside the grid or if the calculated change is zero).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object (standard JavaScript math functions).
- **Internal:** [terrain-brush.ts](/src/terrain/terrain-brush.ts), [terrain-data.ts](/src/terrain/terrain-data.ts).