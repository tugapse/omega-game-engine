## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Terrain Shapes** | [src/terrain/terrain-shapes.ts](/src/terrain/terrain-shapes.ts) |

This component provides specialized geometric tools for modifying terrain data beyond simple brushes. It implements functions for creating specific terrain features such as smooth ramps between two points, terracing slopes into flat steps, and stamping predefined shapes like hills, craters, or volcanoes onto the terrain surface. These tools operate directly on the grid's global vertices, returning the set of vertices that were modified.

This module serves as a specialized terrain modification service within the application's geometry layer. It relies on core terrain data structures from [TerrainGrid](/src/terrain/terrain-data.md) and utilizes brush mechanics imported from [terrain-brush](/src/terrain/terrain-brush.md) to manage falloff and interaction logic.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `terraceHeight` | Function | Calculates the terraced height for a given height `h` based on a fixed `step` distance. |
| `terrace` | Function | Applies a terracing effect to the terrain at a specific point, moving heights towards flat steps based on brush parameters. |
| `StampShape` | Type | Defines the possible shapes for terrain stamping: 'hill', 'crater', 'plateau', or 'volcano'. |
| `stampProfile` | Function | Calculates the normalized height profile (0 to 1) for a given `StampShape` at a normalized distance `t`. |
| `stamp` | Function | Applies a specified stamp shape onto the terrain at a given location with a defined radius and height offset. |
| `RampEnd` | Interface | Defines a point in terrain space, including its X, Z coordinates, and height (H). |
| `ramp` | Function | Lays a straight ramp between two defined `RampEnd` points, influencing vertices within a specified width and hardness. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The module implements several geometric transformations. `terraceHeight` uses `smoothstep` to create stepped height transitions. `stampProfile` uses trigonometric and exponential functions to define the shape's profile. The `ramp` function calculates the linear interpolation parameter ($t$) along the line segment connecting the two endpoints to determine the target height for each affected vertex.
- **Side Effects:** The functions `terrace`, `stamp`, and `ramp` directly mutate the state of the `TerrainGrid` by calling `grid.setVertexHeight(i, j, next)` when a height change is calculated. They also call `touchAround(grid, rect)` to potentially update surrounding terrain data structures.
- **Error Handling:** Functions return `null` if no vertices are changed during the application of the effect (e.g., if the brush falls entirely outside the terrain bounds or if the calculated change is zero).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object functions (e.g., `Math.min`, `Math.max`, `Math.hypot`, `Math.cos`, `Math.exp`).
- **Internal:** [terrain-brush](/src/terrain/terrain-brush.md), [terrain-data](/src/terrain/terrain-data.md).