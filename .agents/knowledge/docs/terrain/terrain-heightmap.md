# Terrain Heightmap (`src/terrain/terrain-heightmap.ts`)

This file provides utilities for representing, manipulating, sampling, and converting terrain height data between various formats, including 16-bit grids, world-space samples, and raw byte arrays.

## Look here to
- calculate the spatial bounds of all chunks within a `TerrainGrid`
- determine the world coordinates covered by a `TerrainGrid`
- sample a continuous height function over a defined world area onto a discrete grid
- apply a box blur filter to smooth an existing `Heightmap`
- convert a `TerrainGrid` into a single `Heightmap` object
- import height data from an external `Heightmap` into a `TerrainGrid`
- convert a `Heightmap` to raw 16-bit little-endian bytes (`.r16` format)
- convert raw 16-bit bytes back into a `Heightmap`

## Not here
- The definition of a chunk or the core `TerrainGrid` structure ([terrain/terrain-data.md](/src/terrain/terrain-data.md)).
- The specific logic for calculating vertex heights within a chunk, only the interface is used (`grid.vertexHeight`).
- The implementation details of the `encodeHeights` function ([terrain/terrain-data.md](/src/terrain/terrain-data.md)).

## How it works
### Exporting Heightmap from Grid
1. Call `gridBounds(grid)` to find the minimum and maximum chunk coordinates (`b`). If `b` is null, return null.
2. Determine the required `width` and `height` based on the chunk bounds and `grid.settings.resolution` (`n`).
3. Initialize a `Float32Array` for heights, filling it with the minimum height from `grid.settings.heightRange[0]`.
4. Iterate over the calculated grid dimensions (i, j).
5. For each point, call `grid.vertexHeight(b.cx0 * n + i, b.cz0 * n + j)` to get the height `h`.
6. If `h` is defined, store it in the `heights` array.
7. Finally, call `encodeHeights(heights, grid.settings.heightRange)` to create the final `Heightmap` and return it.

### Importing Heightmap into Grid
1. Call `gridBounds(grid)` to get the bounding box (`b`). If `b` is null, exit.
2. Calculate the scaling factor `k` based on `grid.settings.heightRange`.
3. Iterate over every chunk (`c`) in `grid.all()`.
4. For each chunk, iterate over its internal grid points (i, j from 0 to `n`).
5. Calculate the corresponding world coordinates (x, y) for the sample point.
6. Use the `sample(x, y)` helper function, which performs bilinear interpolation on the input `map.data` using the map's dimensions and the grid's bounds.
7. Set the chunk's height at the calculated index: `c.heights[j * (n + 1) + i] = sample(...)`.
8. Increment `c.heightVersion` for every chunk processed.

### Smoothing Heightmap
1. Initialize a temporary `Float32Array` (`tmp`) and copy the input `map.data` to a source `Float32Array` (`src`).
2. Execute a two-pass blur: first pass uses `src` to write to `tmp` horizontally; second pass uses `tmp` to write to `src` vertically.
3. Convert the resulting `src` data back into a `Uint16Array` for the output `Heightmap`, rounding the float values.

## Changing it
### Changing the sampling resolution for `exportHeightmap`
1. Modify how `width` and `height` are calculated in `exportHeightmap` to use a different factor than `grid.settings.resolution`.
2. Ensure the loop boundaries in `exportHeightmap` align with the new dimensions.

### Modifying the interpolation method in `importHeightmap`
1. Change the logic inside the `sample` helper function within `importHeightmap` to use a different interpolation technique (e.g., nearest neighbor instead of bilinear).
2. Verify that the coordinate mapping logic (`(c.cx - b.cx0) * n + i`) remains consistent with the new interpolation logic.

## Contracts & pitfalls
- `Heightmap.data` must contain 16-bit unsigned integers (0 to 65535) when used with `encodeHeights` or `heightmapToRaw`.
- `smoothHeightmap` assumes the input `map.data` can be safely converted to `Float32Array` for processing; the rounding step is necessary to return a valid `Heightmap`.
- `importHeightmap` relies on `grid.all()` returning all relevant chunks; if chunks are missing, the resulting heightmap will be based on the initial `gridBounds` and will not reflect the true terrain extent.
- `rawToHeightmap` assumes the input `Uint8Array` is perfectly square and contains 16-bit little-endian data.

## Configuration
No configuration.
