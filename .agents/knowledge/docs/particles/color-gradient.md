# ColorGradient (`particles/color-gradient.ts`)

This file provides a static utility class, `ColorGradient`, responsible for converting a set of color stops into a fixed-size RGBA color table optimized for particle rendering.

## Look here to
- How to generate the fixed-size RGBA color table from a set of color stops?
- What is the constant `STEPS` used for in gradient generation?
- How to use the `ColorGradient.table` method to create the output array?

## Not here
- Particle rendering logic: This file only generates the color data structure.
- Shader graph definitions: The gradients are described as being the same as in the shader graph, but the actual graph logic is elsewhere.

## How it works
### Generating the color table
1. The `ColorGradient.table` method is called with an array of `stops` and an optional output `Float32Array`.
2. It calculates `count`, which is the number of defined color stops based on the length of `stops` divided by 5.
3. It iterates `STEPS` times (where `STEPS` is 64) to fill the output array.
4. In each iteration, it determines the correct color segment (`a` and `b`) based on the current time `t` relative to the stops.
5. It calculates the interpolation factor `k` between the two adjacent stops.
6. It then interpolates the R, G, B, and A values for the current step `i` using `k` and writes them to the output array.

## Changing it
### Adjusting the number of gradient steps
1. Modify the constant `STEPS` at the top of the file.
2. Update `ColorGradient.STEPS` to reflect the new value.
3. Ensure any downstream consumers expecting the fixed size of the output array are aware of the change.

## Contracts & pitfalls
- The input `stops` array must contain color data structured as [stop_time, R1, G1, B1, A1, stop_time, R2, G2, B2, A2, ...].
- The output array is always a `Float32Array` of size `STEPS * 4`.
- If `stops.length` is less than 5, the function returns an array filled with `1`s (opaque white/default).

## Configuration
No configuration.
