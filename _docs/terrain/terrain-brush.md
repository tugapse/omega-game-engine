## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-brush** | [src/terrain/terrain-brush.ts](/src/terrain/terrain-brush.ts) |

This component provides the core logic for manipulating terrain data, allowing users to sculpt heights, paint material layers, and modify plant distribution across a terrain grid. It implements various brush operations—such as raising, lowering, smoothing, flattening, and applying noise—using pure functions operating on a `TerrainGrid` to ensure deterministic results, even across chunk boundaries.

This module functions as a high-level service layer for terrain modification. It takes user input (position, brush settings, tool type) and applies changes to the `TerrainGrid` instance. It interacts with data structures like `TerrainChunkData` and `TerrainGrid` to manage localized changes, and it utilizes `TerrainHistory` to track and allow for undo/redo operations on these complex strokes.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SculptTool` | Type | Defines the available modes for terrain sculpting: 'raise', 'lower', 'smooth', 'flatten', or 'noise'. |
| `BrushSettings` | Interface | Defines the parameters for a brush, including `radius`, `strength`, and `hardness`. |
| `DEFAULT_BRUSH` | Constant | A predefined set of default settings for the brush. |
| `brushFalloff` | Function | Calculates the brush's weight (0 to 1) at a given normalized distance `t` based on the brush's `hardness`. |
| `VertexRect` | Interface | Defines a rectangular area of global vertex indices that was affected by a stroke. |
| `sculpt` | Function | Executes one step of a sculpting tool at a specific terrain coordinate. Returns the affected `VertexRect` or `null`. |
| `touchAround` | Function | Marks all chunks overlapping a given `VertexRect` as needing recalculation of boundary normals. |
| `paint` | Function | Applies or erases material layers at a specific coordinate, returning the list of affected `TerrainChunkData`. |
| `fillSplat` | Function | Iterates over all chunks, applying external weight functions (`weightsAt`) to bake layer weights into the splat textures. |
| `paintPlants` | Function | Applies plant masks ('draw', 'erase', or 'restore') at a specific coordinate, returning the list of affected `TerrainChunkData`. |
| `clearSplat` | Function | Resets all splat layers across the entire `TerrainGrid` to zero. |
| `cutHoles` | Function | Creates circular holes (or fills them) in the terrain grid based on a specified radius around a point. |
| `StrokeKind` | Type | Defines the type of data a stroke modifies: 'heights', 'splat', 'holes', or 'plants'. |
| `HistoryValue` | Interface | A generic interface used by `TerrainHistory` to retrieve and set a saved value. |
| `Step` | Interface | Internal structure used by `TerrainHistory` to record the state changes for a single stroke. |
| `TerrainHistory` | Class | Manages the history of terrain modifications, allowing for undo and redo operations for entire strokes. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `sculpt` function first reads all existing heights within the brush radius into a temporary array to prevent read/write conflicts during smoothing. It then iterates over the affected area, calculating the influence using `brushFalloff` and applying the specific modification based on the `SculptTool` case. `TerrainHistory` manages state snapshots (`Step`) by copying chunks and values before modifications occur.
- **Side Effects:** The code mutates the state of `TerrainGrid` instances passed to `sculpt`, `paint`, `fillSplat`, `paintPlants`, and `cutHoles`. `TerrainHistory` mutates its internal `undoStack` and `redoStack`.
- **Error Handling:** The `sculpt` function returns `null` if the calculated bounding box is invalid or if no vertices were actually changed. `TerrainHistory` handles stack overflow by enforcing a `limit` on the `undoStack`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` (built-in), `Float32Array`, `Uint8Array`.
- **Internal:** [./terrain-data](/src/terrain/terrain-data.ts), [./terrain-noise](/src/terrain/terrain-noise.ts).