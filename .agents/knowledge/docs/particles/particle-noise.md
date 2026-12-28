# ParticleNoise (`src/particles/particle-noise.ts`)

This file implements a deterministic, repeating noise function used to simulate smooth, directional wind fields for particle simulations.

## Look here to
- how to calculate the wind vector at a specific coordinate (x, y, z)
- what the constants `SIDE` (256) and `MASK` (255) control in the noise generation
- how the initial random permutation array (`turns`) is generated using `SeededRandom`
- how the interpolation weights (u, v, w) are calculated for smooth gradient noise

## Not here
- The definition of the `SeededRandom` class ([core/seeded-random.md]).
- The specific values for `windX`, `windY`, and `windZ` arrays, which are initialized internally.

## How it works
### Initializing Noise Data
1. A `SeededRandom` instance is created using a fixed seed (20261).
2. An array `order` is initialized to hold indices from 0 to 255.
3. The `order` array is shuffled using the `SeededRandom` instance.
4. The `turns` array is populated by copying the shuffled `order` twice (for wrapping).
5. The `windX`, `windY`, and `windZ` arrays are populated by generating random values between -1 and 1 for each index in the `order` array.

### Calculating Noise at a Point
1. The input coordinates (x, y, z) are floored to find the base grid cell (x0, y0, z0).
2. Fractional parts (u, v, w) are calculated and transformed using the smoothstep function: $t^2(3-2t)$.
3. The function iterates over the 2x2 grid neighbors in the X dimension.
4. Inside the X loop, it iterates over the 2x2 grid neighbors in the Y dimension.
5. For each neighbor combination, it calculates weights (a, b) based on the Z-axis fractional part (w) and the corresponding X/Y interpolation factors (ku, kv).
6. The wind components (sx, sy, sz) are accumulated by linearly interpolating between the values stored in `windX/Y/Z` at the near and far grid points, weighted by (a, b).
7. The final interpolated values (sx, sy, sz) are returned in the `out` object.

## Changing it
### Changing the Noise Grid Size
1. Modify the constant `SIDE` (currently 256) at the top of the file.
2. Update the initialization of `turns`, `windX`, `windY`, and `windZ` arrays to reflect the new size.
3. Update the loop boundaries and masking logic (`MASK`) within the initialization block.
4. Update the boundary checks (`& MASK`) within the `ParticleNoise.at` method to use the new `MASK`.

## Contracts & pitfalls
- The noise function relies on the fixed seed (20261) for deterministic output; changing this seed will change the entire wind field.
- The interpolation uses a specific smoothstep function ($t^2(3-2t)$); altering this function changes the smoothness of the resulting wind field.
- The coordinate system wraps around every 256 units due to the use of `& MASK`.
- The `out` object must be provided and must have keys 0, 1, and 2 to receive the X, Y, and Z wind components.

## Configuration
No configuration.
