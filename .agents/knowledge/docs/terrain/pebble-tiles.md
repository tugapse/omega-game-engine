# PebbleTiles (`src/terrain/pebble-tiles.ts`)

This file manages the procedural generation of stone instances across terrain tiles, including calculating placement suitability and deriving collision spheres for those instances.

## Look here to
- How to adjust the density or clustering of stones when generating a tile.
- Where to find the default configuration for pebble generation (`DEFAULT_PEBBLES`).
- How to modify the criteria for stone placement based on terrain layers or water level.
- How to extract the collision sphere data from the generated pebble instances.
- What parameters control the size variation and slope tolerance during stone placement.

## Not here
- The definition of the terrain grid structure itself: found in [terrain/terrain-data.md].
- The logic for calculating terrain height or normal vectors: found in [terrain/terrain-data.md].
- The specific implementation of instancing packing: found in [core/render/instancing.md].
- The definition of the `PropSet` structure: found in [props/prop-set.md].

## How it works
### Generating Pebble Instances
1. `PebbleTiles.create` is called with `PebbleGround`, tile coordinates (`tx`, `tz`), tile size, and optional `PebbleOptions`.
2. Options are merged with `DEFAULT_PEBBLES`. A `SeededRandom` instance and a `Noise2D` patch generator are initialized using the seed and tile coordinates.
3. The system iterates over a grid of candidate points (`cells` x `cells`) within the tile area.
4. For each candidate point, checks are performed: existence in the grid, water level check (if `o.water` is set), and checking for presence in the `STONES_CHANNEL`.
5. A `fit` score is calculated:
    a. If `o.fill` is true, `ground.cover` is called to get layer weights, and `fit` accumulates weights for layers specified in `o.layers`.
    b. The slope is calculated using `ground.grid.normalAt`. `fit` is then reduced by a factor derived from `Smooth.step` based on `o.maxSlope`.
    c. `fit` is further adjusted by `PlantChannels.fit` based on painted channels and slope.
    d. If `o.clusters > 0`, `fit` is modified based on the `Noise2D` patch value.
6. If the random check (`r0 >= Math.min(fit, 1)`) passes, a stone is placed: its size (`across`, `tall`) is determined using random values, and it is packed into the appropriate variant's data array using `Instancing.pack`.
7. After iterating all cells, the counts within the variant data arrays are shuffled using a random permutation to ensure distribution.

### Deriving Collision Spheres
1. `PebbleTiles.spheres` is called with a `PropSet` and the generated instance data.
2. It checks if the prop's collision kind is 'sphere' and if the radius is positive.
3. It iterates through the packed instances, checks if the instance's scaled footprint radius is greater than `c.minSize`, and calculates the sphere center and radius, returning an array of `StoneSphere`.

## Changing it
### Adjusting Stone Density and Clustering
1. Modify the `density` or `clusters` properties within `PebbleOptions` or `DEFAULT_PEBBLES`.
2. If changing `clusters`, ensure the `Noise2D` patch generation logic in `PebbleTiles.create` correctly uses the new `clusters` value to modulate the placement probability.

### Changing Placement Suitability Criteria
1. To change which layers are considered for placement when `o.fill` is true, modify the `o.layers` array in `PebbleOptions`.
2. To change the slope tolerance, adjust `o.maxSlope` in `PebbleOptions`.
3. To change the water level exclusion, modify `o.water` in `PebbleOptions`.

## Contracts & pitfalls
- The `PebbleGround.cover` method must correctly return an 8-element `Float32Array` containing layer weights corresponding to the indices used in `PebbleOptions.layers`.
- The random number generator initialization in `PebbleTiles.create` relies on specific XOR operations involving `tx` and `tz` to ensure tile-specific randomness.
- The final shuffling loop in `PebbleTiles.create` assumes `INSTANCE_FLOATS` is large enough to hold all packed data for all variants.
- The `StoneSphere` calculation in `PebbleTiles.spheres` relies on the instance's scale (`data[k + 4]`) being correctly populated by `Instancing.pack`.

## Configuration
No configuration.
