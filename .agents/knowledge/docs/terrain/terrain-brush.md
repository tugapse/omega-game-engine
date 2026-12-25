# TerrainBrush (`src/terrain/terrain-brush.ts`)

This file provides static methods for sculpting terrain height, painting layer weights, modifying plant masks, and managing terrain hole cutting, alongside a complete system for tracking and reverting these modifications via `TerrainHistory`.

## Look here to
- How do I apply a height modification using `sculpt`?
- Where is the logic for painting a specific layer using `paint`?
- How can I implement undo/redo functionality for terrain edits?
- What are the parameters for `TerrainBrush.cutHoles`?
- How is the brush falloff calculated based on `hardness`?
- Where is the logic for baking automatic layer weights into splats (`fillSplat`)?

## Not here
- The definition of `TerrainGrid` or `TerrainChunkData` structures ([terrain/terrain-data.md](/src/terrain/terrain-data.md)).
- The specific implementation of noise generation ([terrain/terrain-noise.md](/src/terrain/terrain-noise.md)).
- The overall application entry points or routing logic ([index.md](/index.md)).

## How it works
### Sculpting Terrain Height
1. Call `TerrainBrush.sculpt` with the `TerrainGrid`, desired `SculptTool`, center coordinates (`x`, `z`), `BrushSettings`, and time step (`dt`).
2. The function first reads all current vertex heights into a temporary array (`old`) to prevent immediate writes from affecting calculations.
3. It iterates over affected grid cells, calculating the falloff weight using `TerrainBrush.falloff`.
4. Based on the `tool` ('raise', 'lower', 'flatten', 'smooth', 'noise'), the new height (`next`) is calculated using the current height (`h`), strength, and falloff.
5. If `next` differs from `h`, `grid.setVertexHeight` is called, and `changed` is set to true.
6. If changes occurred, `TerrainBrush.touchAround` is called to mark neighboring chunks for normal recalculation, and a `VertexRect` is returned.

### Painting Terrain Layers
1. Call `TerrainBrush.paint` providing the `TerrainGrid`, target `layer`, center coordinates, `BrushSettings`, and `dt`.
2. The function iterates over all chunks in the grid.
3. For each chunk, it determines the relevant texel area based on the brush radius and calculates the falloff weight.
4. For each affected texel, it calculates the influence factor `a`.
5. If `erase` is true, the weight fades towards 0; otherwise, the target layer weight increases towards 255, and other layers fade towards 0.
6. If any weight changes, the chunk's `splatVersion` is incremented, and the chunk is added to the returned array.

### Baking Splat Weights
1. Call `TerrainBrush.fillSplat` providing the `TerrainGrid` and a callback function `weightsAt`.
2. The function iterates over every chunk and every splat texel within that chunk.
3. The provided `weightsAt` function is executed to get 8 weights summing to 1 for the given terrain-space coordinate.
4. These weights are converted to bytes (0-255) and written to the chunk's splat data.
5. A final correction step ensures the weights sum exactly to 255 by adjusting the largest weight.
6. The chunk's `splatVersion` is incremented.

### Painting Plants
1. Call `TerrainBrush.paintPlants` specifying the `channel`, center coordinates, `BrushSettings`, `dt`, and `mode` ('draw', 'erase', or 'restore').
2. The function iterates over chunks, calculating the falloff and influence factor `a` for each affected texel.
3. The target value (`target`) is set based on the `mode` (255 for draw, 0 for erase, `PLANTS_NEUTRAL` for restore).
4. The weight in the plant mask is adjusted towards the target using the influence factor.
5. If changes occur, the chunk's `plantsVersion` is incremented, or the plant mask is set if it was previously null.

### History Management
1. To start tracking, call `TerrainHistory.begin(kind)` to open a stroke, setting the `kind` (e.g., 'heights').
2. Before modification, call `TerrainHistory.saveAround` to snapshot all relevant chunks.
3. During modification, call `TerrainHistory.save(chunk)` or `TerrainHistory.saveValue(value)` when a chunk or value is first touched.
4. After modification, call `TerrainHistory.end()` to finalize the stroke and push it to the `undoStack`.
5. Use `undo(grid)` or `redo(grid)` to revert or reapply the last recorded stroke.

## Changing it
### Modifying Sculpting Behavior
1. Adjust the logic inside the `switch (tool)` block within `TerrainBrush.sculpt` to change how 'raise', 'lower', 'smooth', or 'flatten' affect the height calculation.
2. If changing the 'smooth' calculation, ensure the neighbor offsets `[[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]` are correct for the desired neighborhood.
3. If changing the 'noise' application, ensure the `noise.get` call uses the correct scaling factors (`i * s * 0.08`, `j * s * 0.08`).

### Changing Layer Painting Logic
1. Modify the conditional logic inside the inner loop of `TerrainBrush.paint` to alter how the weight `next` is determined based on `erase` or `layer` matching.
2. If you need a different decay rate, adjust the calculation of `a` or the target values (255, 0, `PLANTS_NEUTRAL`).

### Altering History Tracking Scope
1. To change which chunks are snapshotted when starting a stroke, modify the boundary checks within `TerrainHistory.saveAround`.
2. To change the maximum history depth, modify the `limit` parameter in the `TerrainHistory` constructor or the `limit` property.

## Contracts & pitfalls
- `TerrainBrush.sculpt` requires reading all heights *before* modification begins; failure to do so will cause smoothing/noise to use partially updated data.
- `TerrainBrush.paint` and `TerrainBrush.paintPlants` rely on the brush falloff (`f`) being calculated correctly relative to the chunk's origin and the global brush center.
- `TerrainHistory.swap` relies on `TerrainChunkData` having methods like `setHoles` and `setPlants` to correctly apply restored state.
- The `fillSplat` function enforces that the 8 weights provided by `weightsAt` sum to 1, and then forces the final byte sum to 255, which is a specific baking contract.
- `TerrainBrush.touchAround` only touches chunks whose boundaries overlap the modified area by one cell, which is the required scope for normal recalculation.

## Configuration
No configuration.
