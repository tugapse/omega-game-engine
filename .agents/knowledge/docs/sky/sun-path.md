# SunPath (`src/sky/sun-path.ts`)

This file calculates the directional vectors for the sun and moon based on the time of day and lunar phase, providing necessary inputs for rendering shaders.

## Look here to
- How to calculate the sun's direction vector given an hour and noon height.
- How to determine the moon's direction vector based on the sun's position and lunar phase.
- What the light direction vector for the moon should be relative to the sun and moon positions.
- How to calculate the illumination factor for the moon's disc.

## Not here
- Rendering logic: This file only provides directional vectors, not the actual rendering pipeline.
- Global time management: The input `hour` must be provided externally.

## How it works
### Calculating Sun Direction
1. Calculate `angle` using `hour` and `noonHeight`.
2. Calculate `up` and `tilt` from `angle` and `noonHeight`.
3. Return the sun direction vector using `vec3.fromValues` based on `angle`, `up`, and `tilt`.

### Calculating Moon Direction
1. Calculate the adjusted hour by subtracting 12 and `phase * 24` from the input `hour`.
2. Call `SunPath.sun` with the adjusted hour and `noonHeight` to get the moon's direction.

### Calculating Moon Light Direction
1. Calculate the light direction using `vec3.scaleAndAdd` with the sun vector, moon vector, and the dot product of the two vectors scaled by -2.

### Calculating Moon Illumination
1. Calculate the illumination factor by taking `(1 - vec3.dot(moon, sun)) / 2`.

## Changing it
### Adjusting Sun Path Geometry
1. Modify the calculation within `SunPath.sun` to change how `angle` or `tilt` are derived from `hour` or `noonHeight`.
2. Ensure that any calling code correctly interprets the resulting `vec3` output for directional lighting.

### Modifying Moon Phase Influence
1. Adjust the offset calculation in `SunPath.moon` (specifically `hour - 12 - phase * 24`) to change how lunar phase affects the apparent position relative to the sun.
2. Verify that the input `phase` (0 to 1) is correctly interpreted by the calling system.

## Contracts & pitfalls
- The `hour` input for `sun` and `moon` must be within a range that yields meaningful results for the trigonometric functions used.
- The `noonHeight` parameter must be a valid input for `Math.acos` (i.e., between -1 and 1).
- The `phase` parameter for `moon` is expected to range from 0 (full) to 1 (full again).
- The `moonLight` calculation relies on the assumption that the shader expects the light direction to be mirrored relative to the moon's position.

## Configuration
No configuration.
