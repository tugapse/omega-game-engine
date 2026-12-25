# Heightmaps (`src/terrain/terrain-heightmap.ts`)

This file provides utilities for representing, sampling, transforming, and serializing terrain height data between various formats, including 16-bit raw grids and 8-bit image representations.

## Look here to
- How to calculate the world space area covered by a set of chunks in a `TerrainGrid`.
- How to convert a `TerrainGrid` into a single `Heightmap` object using vertex heights.
- How to sample a continuous height function over a defined world area onto a discrete grid.
- How to smooth a `Heightmap` using a two-pass box blur filter.
- How to convert a `Heightmap` into a raw byte array for `.r16` file storage.
- How to import height data from an external `Heightmap` into a `TerrainGrid` using bilinear interpolation.

## Not here
- The definition of a chunk or terrain structure: found in [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The specific height functions used by the terrain: these are provided as callbacks to `Heightmaps.sample`.
- The encoding/decoding logic for height values: `TerrainHeights.encode` is used in `Heightmaps.fromTerrain`.

## How it works
### Calculating Bounds
1. Call `Heightmaps.boundsOf(grid)`: This iterates over all chunks in the `TerrainGrid` via `grid.all()` to find the minimum and maximum chunk coordinates (`cx0`, `cz0`, `cx1`, `cz1`). If the grid is empty, it returns `null`.
2. Call `Heightmaps.areaOf(grid)`: This uses `Heightmaps.boundsOf(grid)` to get the chunk bounds, then multiplies the min/max chunk coordinates by the grid size (`grid.settings.size`) to return the world space bounding box `{ x0, z0, x1, z1 }`.

### Sampling a Height Function
1. Call `Heightmaps.sample(height, area, size)`: It calculates the step sizes (`sx`, `sz`) based on the target `area` and `size`.
2. It iterates through `size` x `size` points, calling the provided `height(x, z)` function for each point within the area.
3. The resulting heights are stored in a `Float32Array`, and the minimum/maximum values are tracked.

### Exporting Terrain to Heightmap
1. Call `Heightmaps.fromTerrain(grid)`: It first calls `Heightmaps.boundsOf(grid)` to get the chunk boundaries.
2. It calculates the required `width` and `height` based on the chunk span and `grid.settings.resolution`.
3. It initializes a `Float32Array` filled with the height range minimum (`range[0]`).
4. It iterates over the calculated grid dimensions, calling `grid.vertexHeight(x, z)` for each point to get the height.
5. If a height is defined, it is stored in the array, and finally, `TerrainHeights.encode` is used to create the final `Heightmap` object.

### Importing Heightmap to Terrain
1. Call `Heightmaps.toTerrain(grid, map)`: It first calls `Heightmaps.boundsOf(grid)` to determine the area of the grid to modify.
2. It calculates the scaling factor `k` based on the grid's height range and the 16-bit maximum (65535).
3. It iterates over every chunk in `grid.all()`. For each chunk, it iterates over a grid of size `(n+1) x (n+1)` (where `n` is resolution).
4. For each point, it calls the internal `sample(x, y)` function, which performs bilinear interpolation on the input `map.data` using the coordinates relative to the grid's bounding box.
5. The interpolated height is stored in the chunk's `heights` array, and `c.heightVersion` is incremented.

## Changing it
### Changing the resolution used when exporting terrain
1. Modify the calculation of `width` and `height` inside `Heightmaps.fromTerrain` to use a different resolution factor instead of `grid.settings.resolution`.
2. Ensure that `TerrainHeights.encode` is still compatible with the new dimensions if the underlying data structure changes.

### Modifying the bilinear interpolation logic in `toTerrain`
1. Adjust the coordinate mapping within the internal `sample` function in `Heightmaps.toTerrain` to change how world coordinates map to the `map.width` and `map.height`.
2. Verify that the scaling factor `k` correctly maps the interpolated height back into the `grid.settings.heightRange`.

## Contracts & pitfalls
- `Heightmap.data` must contain 16-bit values (0-65535) when used with `toRaw` or `fromRaw`.
- `Heightmaps.toTerrain` assumes that the input `map` covers the entire spatial area defined by `grid.boundsOf(grid)`.
- The `smooth` function uses a fixed kernel size determined by the radius `r` and approximates Gaussian smoothing; results are not mathematically perfect Gaussian.
- `Heightmaps.toRaw` assumes the input `Heightmap` data is ordered row-by-row along Z, then X.
- `Heightmaps.fromRgba` scales the red channel value by 257 to map 8-bit intensity to the 16-bit height range.

## Configuration
No configuration.
