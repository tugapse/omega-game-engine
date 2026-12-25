# RuleNoise (`src/terrain/rule-noise.ts`)

This file provides static methods for generating 3D Perlin-like noise values and a combined noise function used by terrain placement rules.

## Look here to
- How to adjust the frequency and weighting of the combined noise in `RuleNoise.at()`?
- Where is the core 3D noise calculation implemented for world coordinates?
- How to modify the hashing mechanism used within `RuleNoise.hash()`?
- What are the input coordinate scaling factors used in `RuleNoise.at()`?

## Not here
- The definition or usage of the terrain placement rules themselves (these consume the output of `RuleNoise.at()`).
- The implementation of the underlying hashing or fractal functions used by other modules (only `RuleNoise.fract` is defined here).

## How it works
### Calculating 3D Noise Value
1. `RuleNoise.value(x, y, z)` calculates the noise by first determining the integer coordinates (`ix, iy, iz`) and fractional parts (`fx, fy, fz`) of the input world point.
2. It then uses a tri-linear interpolation (`lerp`) structure, calling `RuleNoise.hash` at the 8 surrounding integer corners, weighted by the fractional parts (`ux, uy, uz`).
3. The final result is the interpolated noise value between -1 and 1.

### Calculating Shared Terrain Noise
1. `RuleNoise.at(x, y, z)` calls `RuleNoise.value` twice with different frequency multipliers (0.09 and 0.31).
2. It combines these two noise samples using a weighted average: `(Noise1 * 0.65) + (Noise2 * 0.35) - 0.5`.

### Hashing Implementation
1. `RuleNoise.hash(x, y, z)` first calculates fractional parts of scaled inputs using `RuleNoise.fract`.
2. It combines these fractional parts using a specific formula involving constants (31.32) to generate a deterministic pseudo-random value.
3. The result is normalized using `RuleNoise.fract` again.

## Changing it
### Adjusting Noise Combination Weights
1. Modify the coefficients (0.65 and 0.35) in `RuleNoise.at()` to change the influence of the low-frequency vs. high-frequency noise components.
2. Ensure the final offset (-0.5) remains consistent if the input noise range changes.

### Changing Noise Scale
1. Update the multipliers (0.09 and 0.31) passed to `RuleNoise.value` within `RuleNoise.at()` to change the spatial frequency of the generated terrain features.

## Contracts & pitfalls
- `RuleNoise.value` returns a value approximately between -1 and 1, which is assumed by `RuleNoise.at()` for its weighted summation.
- `RuleNoise.hash` relies on `RuleNoise.fract` to correctly handle the input coordinates; modifying `fract` will break the deterministic nature of the hash.
- The combination in `RuleNoise.at()` is hardcoded to produce a value centered around 0 after the final subtraction of 0.5.

## Configuration
No configuration.
