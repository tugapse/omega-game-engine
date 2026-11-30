## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **fillChunk** | [src/terrain/terrain-grow.ts](/src/terrain/terrain-grow.ts) |

This component is responsible for generating or modifying the height data of a specific terrain chunk by blending a provided relief function onto it. Its primary responsibility is to ensure that the new height data smoothly transitions across the boundaries of the chunk, matching the existing heights of neighboring chunks, even if the input relief function dictates a different height at the border.

This function operates within the terrain generation service, acting as a specialized data modifier for the [TerrainGrid](/src/terrain/terrain-data.md). It takes a chunk reference and uses boundary conditions derived from the grid's existing state to sculpt the new heights, ensuring continuity when integrating new terrain features or growing the map.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `fillChunk` | Function | Fills chunk (cx, cz) using a relief function, blending the relief near borders to match existing neighbor heights. Takes the grid, chunk coordinates, the relief function, and an optional blend distance. Returns the modified TerrainChunkData. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The function first identifies boundary vertices that are shared with neighbors and calculates an "anchor" offset based on the difference between the existing height and the relief function's value at that point. It then iterates over the interior vertices of the chunk. For each interior vertex, it calculates a weighted average of the anchor offsets within a defined `blend` distance (reach). This weighted average is then used to modify the base height derived from the relief function, applying a fade factor based on the distance to the nearest anchor to achieve the smooth blend.
- **Side Effects:** Mutates the internal state of the provided `TerrainChunkData` object (`c.heights` and `c.heightVersion++`).
- **Error Handling:** Throws an `Error` if the provided chunk coordinates (`cx`, `cz`) do not correspond to an existing chunk in the `TerrainGrid`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Uint8Array` (Standard JavaScript/TypeScript type)
- **Internal:** [TerrainChunkData](/src/terrain/terrain-data.md), [TerrainGrid](/src/terrain/terrain-data.md)