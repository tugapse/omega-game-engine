# GrassTiles (`src/terrain/grass-tiles.ts`)

This file manages the generation, packing, and distribution of grass tufts across terrain tiles using instancing for rendering efficiency.

## Look here to
- How do I generate the mesh data for a single grass tuft based on specific shape parameters?
- What parameters control the density and placement of grass tufts within a tile?
- Where can I find the predefined grass presets like 'Meadow' or 'Dry'?
- How is the grass coverage sampled across the tile area, considering terrain layers?
- How can I modify the logic for splitting packed tufts into different grass kinds based on weights?

## Not here
- The definition of a single grass tuft mesh structure: defined in [core/mesh.md](/core/mesh.md).
- The implementation of instancing packing logic: handled by [core/render/instancing.ts](/core/render/instancing.md).
- The core random number generation utility: provided by [core/seeded-random.ts](/core/seeded-random.md).

## How it works
### Generating a single tuft mesh
1. Call `GrassTiles.tuft(options, segmentsArg, seedArg)` to generate a `MeshData` object for one tuft.
2. The function calculates blade positions (`v`), normals (`n`), and UV coordinates (`uv`) based on `GrassTuftOptions`.
3. It iterates through blades, calculating curve positions based on `lean` and `droop`.
4. It constructs triangle indices (`idx`) for the mesh.
5. Finally, it creates and returns a `MeshData` instance, ensuring normals are normalized.

### Creating and packing tufts for a tile
1. Call `GrassTiles.create(grid, tx, tz, size, cover, options)` to generate tile data.
2. It first samples grass layer coverage (`cover`) across the tile area to build the `fits` array, which determines local grass presence.
3. It iterates over a grid of potential placement points (`cells` x `cells`).
4. For each point, it checks terrain validity (not a hole, not below water level if specified).
5. It uses the `fitAt` helper to determine the local grass fit probability.
6. If a random check passes against the fit probability, it calculates a scale factor and calls `Instancing.pack` to add the tuft data to the `data` array.
7. After all tufts are placed, the function shuffles the packed data array to randomize the order.

### Splitting tufts by grass kind
1. Call `GrassTiles.split(data, count, kinds, seed, patches)` to distribute tufts.
2. It initializes output structures for each provided `kinds`.
3. It iterates through every packed tuft in the input `data`.
4. For each tuft, it calculates a probability for each kind using `Noise2D` and the `patches` setting.
5. It deterministically selects one kind based on weighted shares derived from the noise and weights.
6. The tuft's data is copied into the selected kind's output structure, and its width/height are scaled according to the kind's dimensions.

## Changing it
### Adjusting default grass tuft shape
1. Modify the `DEFAULT_TUFT` constant in `src/terrain/grass-tiles.ts`.
2. If you need a new preset, add an entry to the `GRASS_PRESETS` array, ensuring you define a new `GrassKind` structure.
3. Ensure any consuming code correctly handles the `GrassTuftOptions` interface.

### Changing tile density or sampling resolution
1. Modify `DEFAULT_GRASS.density` or the `size` parameter in `GrassTiles.create`.
2. Adjust the sampling resolution parameters (`n` and `gap`) within `GrassTiles.create` if the current 1.2m sampling interval is insufficient.

### Altering grass distribution logic
1. Modify the random check threshold in `GrassTiles.create`: `if (r0 >= fit * 1.15) continue;`.
2. Change the scale calculation: `const scale = (0.7 + r3 * 0.6) * (0.6 + 0.4 * Math.min(fit * 1.3, 1));` to alter how fit influences size.

## Contracts & pitfalls
- The `GrassTiles.tuft` function relies on `SeededRandom.create` to produce deterministic geometry for a given seed.
- `GrassTiles.create` requires the `cover` function to correctly integrate terrain layer data via `weights` array indexing (0 to `layers.length - 1`).
- The `fitAt` function assumes that the `fits` array is structured such that `fits[k+1]` and `fits[k+n+1]` are valid indices for bilinear interpolation.
- `GrassTiles.split` relies on the input `data` being correctly packed by `GrassTiles.create` and assumes the instance data structure is consistent with `INSTANCE_FLOATS`.

## Configuration
No configuration.
