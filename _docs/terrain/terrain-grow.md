## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **fillChunk** | [src/terrain/terrain-grow.ts](/src/terrain/terrain-grow.ts) |

This component is responsible for generating or modifying the height data of a specific terrain chunk (`cx`, `cz`) based on a provided continuous height function (`relief`). Its primary duty is to blend the input relief function across the chunk, ensuring that the height values smoothly transition to match the existing heights of neighboring chunks at their shared borders.

It functions as a core service within the terrain generation pipeline. It relies on existing terrain data structures, specifically querying the state of the `TerrainGrid` and accessing the boundary heights held by adjacent chunks, which are defined in [src/terrain/terrain-data.ts](/src/terrain/terrain-data.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `fillChunk` | Function | Fills chunk (cx, cz) using the `relief` function. It blends the relief near borders to match neighbors, using `blend` distance for influence. Returns the updated `TerrainChunkData`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The function first identifies "anchors"—vertices on the chunk's border that are shared with neighbors. For interior points, it calculates a base height from the `relief` function. It then iterates through the anchors within a specified `blend` distance, calculating a weighted average of the height offsets (`a.off`) from these anchors. This weighted average is then faded into the base height to achieve the border blending effect.
- **Side Effects:** Mutates the internal `heights` array of the provided `TerrainChunkData` object (`c`). It also increments `c.heightVersion`.
- **Error Handling:** Throws an `Error` if the chunk specified by `(cx, cz)` cannot be found within the `TerrainGrid`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [src/terrain/terrain-data.ts](/src/terrain/terrain-data.ts)