# Terrain Prop Tiles (`src/terrain/terrain-prop-tiles.ts`)

This file is responsible for scattering instances of terrain props (like grass or stones) onto a specific terrain tile based on terrain data, noise, and user-defined options.

## Look here to
- How to adjust the density or clustering behavior of props on a tile.
- Where to modify the criteria for an entry to be considered for placement (`entryTile` function).
- How to change the sampling rate or resolution when calculating prop fits across the tile (`sampleFits` function).
- How to alter the final placement order of props to achieve a specific falloff pattern.

## Not here
- The definition of terrain properties or the structure of a single prop entry (`TerrainPropEntry` is defined elsewhere).
- The implementation details of how instances are packed into GPU buffers (`core/render/instancing.ts`).
- The core terrain data structure or height/normal retrieval (`./terrain-data`).

## How it works
### Scattering a Tile
1. `entryTile` is called with terrain context (`grid`, `tx`, `tz`, `size`) and configuration (`options`).
2. A random number generator (`random`) and a noise map (`patches`) are initialized using the tile's seed and coordinates.
3. The system iterates over a grid of cells derived from the desired `density`.
4. For each cell, terrain checks are performed: checking for valid terrain data (`c`), ensuring the point is not in a hole, and checking water level constraints (`o.water`).
5. The best fitting entry (`best`) is determined by sampling fits across the tile using `sampleFits` and `readFit`.
6. If a fit is positive, the entry is selected using `pickEntry`.
7. Placement parameters (scale, tint, position) are calculated, potentially modified by clustering logic based on `o.clusters` and `patches`.
8. The instance data is packed into the `EntryTileGroup` using `packInstance` from `core/render/instancing.ts`.
9. Finally, all resulting groups are shuffled using `shuffle` to ensure even distribution.

### Sampling Fits Over the Tile
1. `sampleFits` determines the sampling grid size (`n`) based on `size`.
2. It iterates over the sampling points (i, j) across the tile area.
3. At each point, terrain properties (height `h`, slope) are retrieved.
4. If `o.fill` is true, the `cover` function is called to sample layer weights.
5. For each entry, the fit is calculated: either using `entryFit` (if filling) or `paintedFit` (if relying on manual painting).
6. The final fit value stored in `fits` is a combination of the painted fit and the filled fit, weighted by the painted value.

### Reading Fit Between Samples
1. `readFit` performs bilinear interpolation on the pre-calculated fit values stored in the `CoverGrid` structure, using the local coordinates (`lx`, `lz`) to find the interpolated value between four surrounding sample points.

## Changing it
### Adjusting Prop Density and Clustering
1. Modify `o.density` in `EntryTileOptions` to change the initial candidate density.
2. Adjust `o.clusters` in `EntryTileOptions` to control the influence of noise-based clustering on placement probability.
3. If the noise influence needs changing, modify the scaling factor within the `keep` calculation in `entryTile`.

### Changing Water/Shore Placement Rules
1. Modify `o.water` or `o.shore` in `EntryTileOptions` to change the height threshold for prop placement.
2. If the water level check needs to be bypassed, remove the `if (o.water !== null && h < o.water + o.shore) continue;` check in `entryTile`.

### Altering Fit Calculation Logic
1. To change how painted vs. filled fits interact, modify the logic inside the `entries.forEach` loop within `sampleFits`, specifically the line calculating `fits[k][j * (n + 1) + i]`.
2. To change the sampling resolution, modify the calculation of `n` and `gap` in `sampleFits`.

## Contracts & pitfalls
- The `cover` function passed to `entryTile` must correctly populate the 8-element `weights` array for the terrain at the given coordinates.
- The `readFit` function assumes that the sampled fit array (`g.fits`) is structured as `(n+1) x (n+1)` where the indexing logic `j * (n + 1) + i` holds true.
- The `shuffle` function relies on `INSTANCE_FLOATS` being correctly defined in `core/render/instancing.ts` to correctly slice and copy instance data.
- The `o.sinks` array must have a corresponding entry for every `TerrainPropEntry` if sinking is to be used during placement.

## Configuration
No configuration.
