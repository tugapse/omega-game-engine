# ParticleSorter (`src/particles/particle-sorter.ts`)

This class manages the ordering of particles within a `ParticleBuffer` based on either age or distance from a specified point.

## Look here to
- how to sort particles by age, prioritizing oldest or newest first
- how to sort particles based on their distance from a given (x, y, z) coordinate
- what the maximum number of drawers (`DRAWERS`) is for distance sorting
- how the internal arrays (`_order`, `_keys`, `_far`) are resized when processing a buffer

## Not here
- The definition of a particle buffer: found in [particles/particle-buffer.md](/src/particles/particle-buffer.md).
- The specific particle data (x, y, z, age): contained within the `ParticleBuffer` instance.

## How it works
### Sorting by Age
1. `sortByAge` is called with a `ParticleBuffer` and a boolean `oldestFirst`.
2. It initializes the `order` array to represent indices 0 to `b.count - 1`.
3. It determines the sorting direction (`way` is -1 for oldest first, 1 otherwise).
4. The `order` array is sorted using a custom comparator based on `b.age[one] - b.age[other]` multiplied by `way`.
5. The resulting sorted index array is returned.

### Sorting by Distance
1. `sort` is called with a `ParticleBuffer` and a point (x, y, z).
2. The code iterates through all particles to calculate the distance (`d`) from the point, storing it in `_far` and tracking the nearest (`near`) and furthest (`most`) distances.
3. A scaling factor (`scale`) is calculated based on the range (`most - near`).
4. The `starts` array is initialized and then populated by counting how many particles fall into each distance bin (`keys[i] = (most - far[i]) * scale`).
5. Cumulative sums are calculated in `starts` to create bins for bucket sorting.
6. Particles are placed into the `order` array using the bucket sort mechanism defined by `starts` and `keys`.
7. The final sorted index array is returned.

## Changing it
### Adjusting the distance sorting resolution
1. Change the constant `DRAWERS` at the top of the file to alter the number of bins used in bucket sorting.
2. If changing `DRAWERS`, ensure any downstream code relying on the binning behavior is updated.

### Modifying age sorting logic
1. Alter the logic within the comparator in `sortByAge` to change the criteria for ordering particles (e.g., sorting by a different property if available in `ParticleBuffer`).
2. Ensure the `oldestFirst` boolean correctly maps to the desired sorting direction (`way`).

## Contracts & pitfalls
- The `ParticleSorter` relies on `ParticleBuffer` providing valid, non-null arrays for `x`, `y`, `z`, and `age` up to `b.count`.
- The distance sort assumes `most > near` for meaningful scaling; if `most == near`, the scale is 0, resulting in an arbitrary order based on bucket placement.
- The internal arrays (`_order`, `_keys`, `_far`) are resized dynamically based on `b.capacity` or `b.count` upon first use, which must be accounted for if capacity changes unexpectedly.

## Configuration
No configuration.
