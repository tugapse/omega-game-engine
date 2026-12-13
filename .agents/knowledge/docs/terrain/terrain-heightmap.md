# Terrain Heightmap (`src/terrain/terrain-heightmap.ts`)

This file defines structures and functions for converting terrain data between grid representations, sampled height functions, and various image formats like 16-bit raw data (.r16) or 8-bit grayscale/RGBA.

## Look here to
- determine the bounding box of all chunks currently present in a `TerrainGrid`
- calculate the total spatial area covered by all chunks in terrain space
- sample a continuous height function over a defined spatial area to generate a discrete heightmap
- convert a `TerrainGrid` into a complete `Heightmap` representation
- import a `Heightmap` back into a `TerrainGrid` using bilinear interpolation
- convert a `Heightmap` to raw 16-bit byte format (.r16)
- convert raw 16-bit bytes back into a square `Heightmap`

## Not here
- The definition of `TerrainGrid` or its internal settings: See [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The specific implementation of how chunk heights are calculated: See `grid.vertexHeight` within `TerrainGrid`.
- The logic for encoding heights into the final `Uint16Array` structure: See `encodeHeights` in [terrain/terrain-data.md](/src/terrain/terrain-data.md).

## How it works
### Exporting Heightmap from Grid
1. Call `gridBounds(grid)` to find the minimum and maximum chunk coordinates (`cx0`, `cz0`, `cx1`, `cz1`). If no chunks exist, return `null`.
2. Determine the required width and height based on the chunk bounds and `grid.settings.resolution` (`n`).
3. Initialize a `Float32Array` for heights, filling it with the lowest value from `grid.settings.heightRange`.
4. Iterate over the calculated width and height, calling `grid.vertexHeight(b.cx0 * n + i, b.cz0 * n + j)` for each vertex.
5. If `grid.vertexHeight` returns a defined height, store it in the `heights` array.
6. Return a `Heightmap` object, using `encodeHeights` to convert the `Float32Array` to `Uint16Array`.

### Importing Heightmap into Grid
1. Call `gridBounds(grid)` to get the bounds (`b`). If no bounds exist, exit.
2. Determine the grid dimensions (`width`, `height`) based on the chunk bounds and resolution (`n`).
3. Define a `sample(x, y)` function that performs bilinear interpolation between the provided `map` data points.
4. Iterate over every chunk in `grid.all()`.
5. For each chunk, iterate over its vertices (from `i=0` to `n` and `j=0` to `n`).
6. Calculate the corresponding terrain space coordinates (`x`, `y`) for the vertex.
7. Call `sample(x, y)` to get the interpolated height, and assign it to `c.heights[j * (n + 1) + i]`.
8. Increment `c.heightVersion` for every chunk processed.

### Smoothing Heightmap
1. Convert the input `Heightmap.data` (`Uint16Array`) to a `Float32Array` (`src`).
2. Create a temporary `Float32Array` (`tmp`).
3. Execute the `pass` function twice: first horizontally (`pass(src, tmp, true)`), then vertically (`pass(tmp, src, false)`).
4. The `pass` function iterates over the map, calculating the average of values within a radius `r` (clamped to boundaries) from the source array into the destination array.
5. Convert the final smoothed `Float32Array` (`src`) back into a `Uint16Array` (`data`) by rounding the values.
6. Return the new `Heightmap`.

## Changing it
### Adjusting Heightmap Resolution for Export
1. Modify the calculation of `width` and `height` within `exportHeightmap` to use a different factor than `grid.settings.resolution`.
2. Ensure that the loop bounds in `exportHeightmap` correctly match the new `width` and `height`.

### Changing Bilinear Interpolation Behavior
1. Modify the `sample` function inside `importHeightmap` to use a different interpolation method (e.g., nearest neighbor) instead of the current bilinear calculation.
2. Update the coordinate mapping logic if the new interpolation method requires different input scaling.

### Modifying the Smoothing Kernel Size
1. Change the default value of `r` in the `smoothHeightmap` function signature or its internal usage.
2. If changing the default, ensure the documentation reflects the new default radius.

## Contracts & pitfalls
- `gridBounds` returns `null` if `grid.all()` is empty; subsequent calls relying on bounds must check for this.
- `gridArea` defaults to a size defined by `grid.settings.size` if no chunks are present.
- `smoothHeightmap` performs two passes (horizontal then vertical) to approximate a Gaussian blur; the radius `r` controls the extent of the averaging.
- `importHeightmap` assumes the input `map` dimensions are compatible with the terrain space defined by `gridBounds` and `grid.settings.resolution`.
- `heightmapToRaw` assumes the input `Heightmap.data` contains valid 16-bit height values.

## Configuration
No configuration.
