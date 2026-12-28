# TerrainBrush (`src/terrain/terrain-brush.ts`)

This file provides static methods for sculpting terrain heights, painting layer weights, modifying plant masks, and managing terrain holes, alongside a comprehensive `TerrainHistory` class for undo/redo functionality.

## Look here to
- How do I apply a height modification using the `raise` or `lower` tool?
- Where is the logic for calculating the brush falloff based on hardness?
- How do I implement an undo/redo feature for terrain modifications?
- What are the parameters needed to paint a specific terrain layer or plant channel?
- How is the terrain state saved when tracking a stroke for history?
- How do I clear all existing layer paintings across the entire grid?

## Not here
- The definition of `TerrainGrid` or `TerrainChunkData` structures ([terrain/terrain-data.md](/src/terrain/terrain-data.md)).
- The noise generation logic ([src/terrain/terrain-noise.md](/src/terrain/terrain-noise.md)).
- The specific plant channel definitions ([src/terrain/plant-channels.md](/src/terrain/plant-channels.md)).

## How it works
### Sculpting Terrain Heights
1. The entry point is `TerrainBrush.sculpt(grid, tool, x, z, brush, dt, target)`.
2. The function first reads all current heights into a temporary array (`old`) to prevent smoothing from reading its own writes.
3. It iterates over grid cells within the brush radius, calculating the falloff weight (`f`) using `TerrainBrush.falloff`.
4. Based on the `tool` ('raise', 'lower', 'flatten', 'smooth', 'noise'), the next height (`next`) is calculated using the current height (`h`), brush strength, and falloff.
5. If `next` differs from `h`, `grid.setVertexHeight` is called, and `changed` is flagged.
6. If changes occurred, `TerrainBrush.touchAround` is called to mark affected chunks for normal recalculation.

### Painting Terrain Layers
1. The entry point is `TerrainBrush.paint(grid, layer, x, z, brush, dt, erase)`.
2. The function iterates over all chunks in the grid.
3. For each chunk, it determines the overlapping texel area based on brush radius and calculates the falloff weight (`f`).
4. The influence factor `a` is calculated based on strength and falloff.
5. For every relevant texel, the weight `w` is updated: if `erase` is true, it fades towards 0; otherwise, if the layer matches, it grows towards 255; otherwise, it fades towards 0.
6. If any weight changes, the chunk is added to the returned list of changed chunks.

### Filling Splat Weights
1. The entry point is `TerrainBrush.fillSplat(grid, weightsAt)`.
2. It iterates over every chunk and every texel within that chunk.
3. The provided `weightsAt` function is called to generate 8 weights for the current terrain-space coordinate.
4. These weights are converted to bytes (0-255).
5. A normalization step ensures the sum of the 8 bytes equals 255, adjusting the largest weight if necessary.
6. The chunk's `splatVersion` is incremented.

### Painting Plants
1. The entry point is `TerrainBrush.paintPlants(grid, channel, x, z, brush, dt, mode)`.
2. It iterates over chunks, calculating the falloff weight (`f`) for each overlapping texel.
3. The influence factor `a` is calculated.
4. The target value (`target`) is determined by the `mode` ('draw' -> 255, 'erase' -> 0, 'restore' -> `PLANTS_NEUTRAL`).
5. The existing mask weight (`w`) is updated towards the `target` based on `a`.
6. If changes occur, the chunk's plant mask is updated or set, and `c.plantsVersion` is incremented.

### Cutting Holes
1. The entry point is `TerrainBrush.cutHoles(grid, x, z, radius, hole)`.
2. It iterates over all chunks.
3. It calculates the bounding box of grid cells that might overlap the cut circle.
4. For each cell center within the bounding box, it checks if the distance to the cut center is less than `radius`.
5. If the distance check passes, `c.setHole(i, j, hole)` is called to modify the chunk's hole state.

### Terrain History Flow
1. To start tracking, `TerrainHistory.begin(kind)` is called, setting the `open` state.
2. Before a modification step, `TerrainHistory.saveAround(grid, x, z, radius)` is called to snapshot affected chunks.
3. During modification, `TerrainHistory.save(chunk)` or `TerrainHistory.saveValue(value)` is called if the state changes for the first time in the current stroke.
4. Upon completion, `TerrainHistory.end()` is called, pushing the recorded `Step` onto the `undoStack` and clearing the `redoStack`.
5. `undo()` or `redo()` calls `swap`, which pops a `Step`, applies the inverse changes (restoring chunks/values), and pushes the step onto the opposite stack.

## Changing it
### Modifying Sculpting Behavior
1. Adjust the calculation within `TerrainBrush.sculpt` for the specific `tool` case (e.g., changing the formula for `smooth`).
2. If the change affects how the brush interacts with neighbors, ensure `TerrainBrush.touchAround` is still called at the end of `sculpt`.

### Changing Layer Painting Dynamics
1. Modify the growth/decay logic inside `TerrainBrush.paint` within the `else if (k === layer)` block to change how the target layer accumulates weight.
2. If the painting speed needs to change, adjust the multiplier `10` in the calculation of `a`.

### Implementing a New Stroke Kind
1. Define a new `StrokeKind` member in `StrokeKind`.
2. Update `TerrainHistory.copyOf` to handle the new kind, specifying which chunk properties (`heights`, `splat`, `holes`, `plants`) need to be saved for that kind.
3. Update `TerrainBrush.begin` and `TerrainBrush.end` logic if necessary to recognize the new kind.

## Contracts & pitfalls
- `TerrainBrush.sculpt` relies on reading all heights *before* writing any to ensure smoothing operates on the original state.
- `TerrainBrush.paint` and `TerrainBrush.paintPlants` rely on the brush falloff (`f`) being correctly calculated relative to the chunk's origin and the global coordinates.
- `TerrainHistory` requires that `TerrainChunkData` methods like `setHoles` and `setPlants` correctly update the chunk state when restoring from history.
- `TerrainBrush.fillSplat` enforces that the 8 weights provided by `weightsAt` must sum to 1 (or 255 after scaling) by artificially boosting the largest weight.
- `TerrainHistory.undo` and `TerrainHistory.redo` must correctly call `TerrainBrush.touchAround` when restoring height data to ensure downstream systems (like normal generation) are aware of the change.

## Configuration
No configuration.
