# AmbientHarmonics (`src/reflections/ambient-harmonics.ts`)

This file provides the mathematical framework and implementation for calculating ambient light using spherical harmonics, specifically for integrating light from cubemaps.

## Look here to
- How to calculate the nine color components of ambient light from cubemap faces.
- Where the constant `SHARE` array is defined for spherical harmonic weighting.
- How to compute the light received by a surface given its normal vector (`AmbientHarmonics.at`).
- What the `AMBIENT_FLOATS` constant represents in terms of data size.

## Not here
- The definition of `CubeViews` or `FACE_COUNT` (see [./cube-views.md](/src/reflections/cube-views.md)).
- The specific shader function `skyLightAt` that consumes the results.

## How it works
### Calculating Ambient Light from Cubemaps
1. The process iterates through all six faces (`FACE_COUNT`) of the cubemap.
2. For each face, it iterates over every texel (`row` and `column`) within the face's `size`.
3. For each texel, the direction vector `d` is calculated by transforming the normalized UV coordinates (`u`, `v`) using the face's world view matrix (`CubeViews.toWorld(face)`).
4. The `covered` factor is calculated based on the texel's position to account for spherical projection falloff.
5. The spherical harmonic terms are generated using `AmbientHarmonics.terms(d)`.
6. The contribution of the texel is accumulated into the output array `out` by multiplying the texel color, the harmonic terms, the `SHARE` weight, and the `covered` factor.
7. Finally, the accumulated values in `out` are normalized by dividing by `whole` (the total coverage) and multiplying by $4\pi$ to produce the final `Float32Array`.

### Calculating Light at a Normal
1. The `AmbientHarmonics.terms` function is called with the surface `normal` to generate the nine harmonic coefficients for that direction.
2. The `sum` helper function is defined to calculate the total light for a specific color channel (R=0, G=1, B=2).
3. The sum is calculated by reducing over the terms, summing the product of each term and the corresponding light value from the input `light` array, ensuring the result is non-negative (`Math.max(0, ...)`).
4. The final result is an array containing the summed R, G, and B values.

## Changing it
### Adjusting Spherical Harmonic Weights
1. Modify the `SHARE` array to change the relative importance of each harmonic term.
2. Ensure any downstream consumer that relies on the current weighting scheme is updated if the mathematical basis changes.

### Changing Cubemap Integration Logic
1. Modify the loop structure within `AmbientHarmonics.of` if the iteration order or sampling method needs to change.
2. If the definition of `covered` needs adjustment, update the formula: `4 / (size * size * Math.pow(1 + u * u + v * v, 1.5))`.

## Contracts & pitfalls
- The input `faces` array must contain six elements corresponding to the six faces defined in `CubeViews`.
- The input `faces` must be structured such that the texel data for each face is contiguous and accessible via the index calculation `(row * size + column) * 4`.
- The final output of `AmbientHarmonics.of` is scaled by $4\pi / \text{whole}$, meaning the input light values must be consistent with this normalization factor.
- The `AmbientHarmonics.terms` function expects the input array to contain exactly three components (x, y, z) for the direction vector.

## Configuration
No configuration.
