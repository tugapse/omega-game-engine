# SkyMotion (`src/sky/sky-motion.ts`)

This file contains static methods that calculate various physical and visual parameters for rendering the sky, including star rotation, cloud positioning, and atmospheric lighting effects based on time and environmental settings.

## Look here to
- How to calculate the matrix for star rotation based on time and speed.
- What parameters control the spatial distribution and shape of the clouds.
- How to determine the light vector for the moon based on its phase.
- Where to find the constants defining the star axis and cloud noise parameters.
- How the cloud offset changes based on wind heading and time.

## Not here
- The definition of the `Smooth` function used for fading effects ([core/smooth.md](/core/smooth.md)).
- The specific implementation of `gl-matrix` vector/matrix operations.

## How it works
### Star Rotation
1. Calculate the rotation matrix using `mat3.fromQuat` by setting an axis-angle quaternion using `quat.setAxisAngle` with the constant `STAR_AXIS` and the input time/speed.

### Star Fading
1. Determine the star visibility by passing the `sunHeight` through `Smooth.step(0, -0.15, sunHeight)`.

### Sun Glow
1. Determine the sun glow intensity by passing the `sunHeight` through `Smooth.step(-0.25, 0, sunHeight)`.

### Cloud Offset Calculation
1. Calculate the angle and movement factors (`angle`, `way`, `along`, `other`) from inputs.
2. Return a `vec3` composed of position offsets derived from `PLACE` modified by the calculated movement and seed variations.

### Cloud Shape Calculation
1. Calculate the `cover` factor based on `weather` and `sparsity`.
2. Return a tuple containing tiling, cover, thickness, and repetition factors derived from inputs and constants.

### Cloud Size Calculation
1. Calculate the cloud size by clamping the ratio of `TILING` to the input `tiling` (or 1e-3) between 0.15 and 1.5.

### Cloud Drift Calculation
1. Calculate the angle and movement factor (`along`) from inputs.
2. Return a tuple of four values representing positional and shape drift based on seed and time/speed.

### Moon Light Calculation
1. Calculate the angle based on the `phase`.
2. Determine the `right` vector using cross products involving the input `direction`.
3. Calculate the base `light` vector using cosine of the angle.
4. Return the final normalized light vector, incorporating the sine of the angle for directional modification.

## Changing it
### Adjusting Star Rotation Axis
1. Modify the constant `STAR_AXIS` to change the celestial pole orientation.
2. Update the `starRotation` method if the rotation logic needs to incorporate new factors.

### Modifying Cloud Noise Parameters
1. Change `MAX_OCTAVES` to alter the maximum detail level of the cloud noise.
2. Adjust `PLAIN_SEED` or `PLACE` to shift the base cloud pattern in the noise space.
3. Modify `MAP_SPAN` to change the physical coverage scale of the clouds.

### Changing Cloud Visual Properties
1. Adjust the default tiling constant `TILING` to change the base cloud density.
2. Modify the logic inside `cloudShape` to alter how `weather`, `sparsity`, or `repetition` influence the output factors.

## Contracts & pitfalls
- The `cloudOffset` calculation relies on the input `heading` being in degrees (0 to 360).
- The `cloudShape` output relies on `weather` being 0 (few clouds) or 1 (all covered) for expected visual results.
- The `cloudSize` function clamps its output between 0.15 and 1.5; inputs outside this range will be capped.
- The `moonLight` calculation assumes the input `direction` is a valid, non-zero vector for cross product stability.

## Configuration
No configuration.
