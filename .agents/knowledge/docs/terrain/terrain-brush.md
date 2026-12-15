# Terrain Brush (`src/terrain/terrain-brush.ts`)

This file provides the core logic for modifying terrain geometry (heights, splat layers, holes, and plants) using various sculpting tools, and it manages the history tracking for these modifications.

## Look here to
- How do I change the falloff curve used by `brushFalloff`?
- Where is the logic to apply a 'smooth' sculpting tool?
- How do I implement an undo/redo feature for terrain changes?
- What are the parameters for `paint` when erasing layers?
- How can I modify the area affected by `touchAround` after a `sculpt` operation?
- What is the difference between `paint` and `paintPlants`?

## Not here
- The definition of `TerrainGrid` or `TerrainChunkData` itself: see [terrain/terrain-data.md].
- The implementation of the underlying noise function: see [terrain/terrain-noise.md].
- The main entry point for terrain operations: see [index.md].

## How it works
### Sculpting Height Modifications
1. `sculpt` is called with a `TerrainGrid`, `SculptTool`, center coordinates $(x, z)$, `BrushSettings`, and time step $dt$.
2. The function calculates the bounding box $(i0, j0)$ to $(i1, j1)$ based on the brush radius and grid resolution.
3. It reads all initial heights into a temporary array `old` to prevent self-feeding during smoothing.
4. It iterates over all affected vertices $(i, j)$, calculates the falloff weight $f$ using `brushFalloff`, and determines the next height based on the `tool` case ('raise', 'lower', 'flatten', 'smooth', 'noise').
5. If the calculated `next` height differs from the original height $h$, `grid.setVertexHeight(i, j, next)` is called, and `changed` is set to true.
6. If changes occurred, `touchAround` is called to mark affected chunks, and the bounding box is returned.

### Painting Terrain Layers
1. `paint` iterates over all chunks in the grid.
2. For each chunk, it determines the overlapping texel area based on the brush radius and chunk origin.
3. It iterates over the overlapping texels $(sx, sy)$, calculates the falloff $f$, and determines the influence factor $a$.
4. For each layer $k$, the weight $w$ is updated: if `erase` is true, $w$ fades towards 0; otherwise, if $k$ matches the target `layer`, $w$ increases towards 255; otherwise, $w$ fades towards 0.
5. If any weight changes, the chunk's `splatVersion` is incremented and the chunk is added to the result array.

### Filling Splat Layers from Weights
1. `fillSplat` iterates over every chunk and every texel $(sx, sy)$ within that chunk.
2. The provided `weightsAt` function is executed to get 8 weights $w$ for the texel in terrain space.
3. These weights are rounded to bytes (0-255) and stored in the chunk's splat data.
4. A correction step ensures the sum of the 8 weights equals 255 by adjusting the largest weight.
5. The chunk's `splatVersion` is incremented.

### Painting Plants
1. `paintPlants` iterates over all chunks.
2. It calculates the target value (255 for 'draw', 0 for 'erase', or `PLANTS_NEUTRAL` for 'restore').
3. It iterates over overlapping texels, calculates falloff $f$ and influence $a$.
4. The existing plant weight $w$ is updated towards the `target` based on the mode.
5. If changes occur, the chunk's `plantsVersion` is incremented, or the plant mask is set if it was null.

### History Management
1. `TerrainHistory` tracks strokes using `undoStack` and `redoStack`.
2. `begin(kind)` initializes a new stroke, setting the tracking `kind`.
3. `save(chunk)` and `saveValue(value)` record the state of chunks and specific values the first time they are touched during an open stroke.
4. `end()` finalizes the stroke, pushing the recorded state onto the `undoStack` and clearing the `redoStack`.
5. `undo()` or `redo()` calls `swap`, which pops a `Step` from the appropriate stack, applies the saved state back to the chunks/values, and pushes the state onto the opposite stack.

## Changing it
### Modifying Sculpting Tool Behavior
1. Modify the logic inside the `switch (tool)` block within `sculpt` to change how `next` height is calculated for a specific tool.
2. If the change affects how the brush interacts with neighbors (e.g., smoothing), ensure the `touchAround` call in `sculpt` correctly uses the resulting `VertexRect`.
3. If the tool relies on external data (like noise), ensure the `Noise2D` instance is correctly initialized or passed in.

### Changing Plant Painting Modes
1. Modify the calculation of `target` inside `paintPlants` to introduce a new painting mode.
2. Update the logic within the loop to handle the new mode's transition calculation instead of the existing 'draw', 'erase', or 'restore' logic.
3. If the new mode requires different state tracking, update the `StrokeKind` and the `copyOf` function accordingly.

### Adjusting History Stack Limits
1. Change the `limit` value in the `TerrainHistory` constructor call.
2. If the limit change requires different behavior upon overflow, modify the logic inside `TerrainHistory.end()` where `this.undoStack.shift()` is called.

## Contracts & pitfalls
- `sculpt` relies on reading all initial heights *before* any modification to ensure smoothing operates on the original state.
- `touchAround` must be called after `sculpt` returns a non-null `VertexRect` to correctly update chunk versions for boundary reads.
- `TerrainHistory.swap` relies on `c.setHoles` and `c.setPlants` existing on `TerrainChunkData` to correctly restore hole/plant states.
- `fillSplat` assumes that the 8 weights returned by `weightsAt` are intended to sum to 1, and it enforces a sum of 255 for the byte representation.
- `paintPlants` relies on `c.plants` being present or being set via `c.setPlants(mask)` if it was null, especially when `mode` is 'restore'.

## Configuration
No configuration.
