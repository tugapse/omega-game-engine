# Terrain Brush (`src/terrain/terrain-brush.ts`)

This file provides the core logic for manipulating terrain geometry (heights, splat layers, holes, and plant masks) using various sculpting and painting tools across chunk boundaries.

## Look here to
- How to change the falloff curve for sculpting tools like 'raise' or 'smooth'.
- Where to find the function to apply automatic layer weights across a terrain area (`fillSplat`).
- How to implement undo/redo functionality for terrain modifications (`TerrainHistory`).
- What parameters control the brush size and intensity for sculpting operations (`BrushSettings`).
- How to modify the logic for painting specific terrain layers or plant channels (`paint` or `paintPlants`).

## Not here
- The definition of terrain chunk data or grid structure itself ([terrain/terrain-data.md]).
- The implementation of noise generation ([terrain/terrain-noise.md]).
- The specific structure of terrain caves or external history values ([HistoryValue]).

## How it works
### Sculpting Height Changes
1. `sculpt` is called with a `TerrainGrid`, a `SculptTool`, coordinates, `BrushSettings`, and time step `dt`.
2. It first reads all existing heights within the affected area into a temporary array (`old`) to ensure calculations are based on pre-modification data.
3. It iterates over the affected vertices, calculates the brush falloff (`f`) based on distance and `brush.hardness`.
4. Based on the `tool` ('raise', 'lower', 'flatten', 'smooth', 'noise'), a new height (`next`) is calculated using the falloff and strength.
5. If `next` differs from the original height, `grid.setVertexHeight` updates the height, and `changed` is marked true.
6. If changes occurred, `touchAround` is called to update neighboring chunk normals, and the `VertexRect` of changes is returned.

### Painting Terrain Layers
1. `paint` iterates over every chunk in the grid.
2. For each chunk, it determines the relevant texture coordinates based on the brush radius and chunk origin.
3. It iterates over the relevant texels, calculating the falloff (`f`) and the influence factor (`a`).
4. For each layer, it applies the change: increasing the weight towards 1 if `layer` matches, or fading the weight if `erase` is true or the layer does not match.
5. If any texel in a chunk is modified, the chunk is added to the returned list of changed chunks.

### Painting Plants
1. `paintPlants` iterates over all chunks.
2. It determines the target value (255 for 'draw', 0 for 'erase', or `PLANTS_NEUTRAL` for 'restore').
3. It iterates over relevant texels, calculating the falloff (`f`) and influence factor (`a`).
4. The mask value is updated based on the mode, ensuring the change is rounded away from the current value.
5. If changes occur, the chunk's plant mask is updated or set, and the chunk is returned.

### Terrain History Management
1. `TerrainHistory` manages two stacks: `undoStack` and `redoStack`.
2. `begin(kind)` initializes a new stroke context, setting the `kind` ('heights', 'splat', etc.).
3. `save(chunk)` copies the state of a chunk (heights, splat, holes, or plants) if it hasn't been saved for the current stroke.
4. `saveValue(value)` saves the state of a specific `HistoryValue` if it hasn't been saved.
5. `end()` finalizes the stroke, pushing the current state onto the `undoStack` and clearing the `redoStack`.
6. `undo()` or `redo()` pops a step, reverses the changes (restoring copies), and updates the grid state accordingly.

## Changing it
### Modifying Sculpt Tool Behavior
1. Change the logic inside the `switch (tool)` block within `sculpt` to alter how `next` is calculated for a specific tool.
2. If changing the effect of 'smooth', you may need to adjust the neighbors considered in the inner loop of `sculpt`.
3. If changing the effect of 'noise', modify the constant used in `noise.get()` call within `sculpt`.

### Adjusting Brush Falloff Shape
1. Modify the `brushFalloff` function to change the mathematical curve used for falloff.
2. If changing the falloff, ensure the `hardness` parameter remains consistent with how it is used in `sculpt` and `paint` functions.

### Implementing a New Stroke Kind
1. Define a new entry in `StrokeKind` (e.g., `'caves'`).
2. Update `copyOf` to handle the new kind by defining how to serialize/deserialize the associated data.
3. Update `TerrainHistory.swap` to correctly apply and revert the changes for the new kind when undoing/redoing.

## Contracts & pitfalls
- `sculpt` requires reading all old heights before writing any new heights to prevent immediate feedback loops during smoothing.
- `paint` and `paintPlants` rely on `dt` and `brush.strength` to calculate the influence factor `a`, which must be kept positive.
- `TerrainHistory.undo` and `TerrainHistory.redo` rely on `touchAround` being called correctly when restoring height changes to ensure border normals are recalculated.
- `fillSplat` assumes that the input `weightsAt` function provides weights that sum up to 1 across the 8 channels, and it enforces this by adjusting the top weight to sum to 255.
- `paintPlants` relies on `PLANTS_NEUTRAL` being the correct baseline value for restoration.

## Configuration
No configuration.
