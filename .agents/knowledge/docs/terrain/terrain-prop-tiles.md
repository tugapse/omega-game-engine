# PropTiles (`src/terrain/terrain-prop-tiles.ts`)

This file is responsible for scattering instances of terrain props (like grass or stones) across a terrain tile based on various environmental and configuration parameters.

## Look here to
- How to adjust the density of props scattered on a tile using `EntryTileOptions.density`.
- Where to modify the logic for how props are selected and placed within `PropTiles.create`.
- How to change the spatial distribution of props using `EntryTileOptions.clusters` and `Noise2D`.
- Where to find the logic for interpolating prop fit values between sampled points in `PropTiles.readFit`.
- How to modify the initial random seed used for tile scattering in `PropTiles.create`.

## Not here
- The definition of terrain data structures like `TerrainGrid` ([./terrain-data.md]).
- The implementation details of rendering instancing, which is used via `Instancing` ([../core/render/instancing.md]).
- The specific logic for noise generation, which is used via `Noise2D` ([./terrain-noise.md]).

## How it works
### Scattering Props on a Tile
1. `PropTiles.create` is called, initializing a `SeededRandom` and `Noise2D` based on `options.seed`.
2. It calculates the grid resolution (`cells`) based on `options.density`.
3. It calls `PropTiles.sampleFits` to generate a `CoverGrid` containing fit weights sampled across the tile.
4. It iterates over every cell (`i`, `j`) within the tile area.
5. For each cell, it checks for terrain validity (not a hole, water level check).
6. It determines the best fitting entry (`best`) by reading interpolated fit values from the `CoverGrid` using `PropTiles.readFit`.
7. If `best > 0`, it applies clustering logic if `options.clusters > 0`.
8. It selects a specific entry (`k`) using `PropEntries.pick` based on random numbers.
9. It calculates the prop scale based on the entry's size and the fit value.
10. It packs the instance data (position, scale, variant) into the corresponding `EntryTileGroup` using `Instancing.pack`.
11. Finally, `PropTiles.shuffle` is called on each group to randomize the drawing order.

### Sampling Fit Weights
1. `PropTiles.sampleFits` determines the sampling grid size (`n`) based on tile size.
2. It iterates over the sample points (`i`, `j`) on the grid.
3. At each point, it reads terrain properties (height, slope, water coverage) from `TerrainGrid`.
4. It calls the provided `cover` function if `options.fill` is true.
5. It calculates the fit for every entry (`e`) using `PropEntries.fit`, potentially incorporating painted data from `PlantChannels`.
6. The resulting fit values are stored in the `CoverGrid`.

## Changing it
### Adjusting Prop Density
1. Modify `options.density` in the call to `PropTiles.create`.
2. This directly affects the `step` calculation and the resulting `cells` count in `PropTiles.create`.

### Changing Prop Placement Logic
1. Modify the conditional checks inside the main loop of `PropTiles.create` (e.g., water level check, hole check).
2. If altering how fit is determined, modify the logic within `PropEntries.fit` (if that file were accessible) or adjust the inputs to `PropTiles.sampleFits`.

### Modifying Tile Shuffling
1. Adjust the implementation of `PropTiles.shuffle` if the current random shuffling behavior is insufficient for even distribution.

## Contracts & pitfalls
- The `cover` function passed to `PropTiles.create` must correctly populate the 8-element `weights` array for the terrain layer evaluation.
- The `EntryTileGroup.data` array must be large enough to hold `cells * cells * INSTANCE_FLOATS` elements for the given `cells` count.
- The `PropTiles.readFit` function relies on interpolation between samples; large gaps between samples can lead to inaccurate fit readings.
- The `Instancing.pack` function assumes the provided scale and tint values are within acceptable rendering bounds.

## Configuration
No configuration.
