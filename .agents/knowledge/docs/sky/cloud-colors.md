# CloudColoring (`src/sky/cloud-colors.ts`)

This file defines the mathematical models and static methods for calculating the light and shade colors of clouds based on environmental inputs like the sun, horizon, and weather.

## Look here to
- How to calculate cloud colors under a plain sky given weather and sun/horizon data?
- What is the logic for determining cloud color when the sun is below the night threshold?
- How to calculate cloud colors when the atmosphere is present, considering weather impact?
- Where is the constant `NIGHT` defined for determining light source transition?

## Not here
- The definition of `Rgb` color structure: defined in `./air`.
- The implementation of smooth interpolation: found in [core/smooth.md](/core/smooth.md).
- The specific meaning of `weather` values (0 clear, 1 storm): documented in the `plain` method signature.

## How it works
### Plain Sky Coloring
1. `CloudColoring.plain` takes `horizon`, `sun`, and `weather`.
2. It calculates `light` using a mix of the sun color, a fixed light array, and the weather factor.
3. It calculates `shade` using a mix of the horizon color and a fixed shade array, modulated by weather.

### Light Source Determination
1. `CloudColoring.source` checks if `sun[1]` is greater than `NIGHT` (-0.1).
2. If true, it returns the sun's color as the light source.
3. If false, it calculates `strength` using `MOONLIGHT` and `Smooth.step` functions based on sun and moon heights.
4. If `strength` is calculated, it returns the moon color scaled by `strength` as the light source.

### Atmospheric Lighting
1. `CloudColoring.lit` calculates a `dark` factor based on `weather` (clamped between 0 and 2).
2. It calculates `light` by scaling the input `sunlight` by a factor that decreases with `dark`.
3. It calculates `shade` by scaling the input `horizon` by a factor that decreases with `dark`.

## Changing it
### Adjusting Plain Sky Color Constants
1. Modify the hardcoded arrays (`[0.75, 0.77, 0.8]` for light, `[0.45, 0.47, 0.5]` for shade) within `CloudColoring.plain`.
2. Ensure the input arrays (`horizon`, `sun`) match the expected dimensionality for the `each` helper.

### Modifying Night/Moonlight Transition
1. Change the constant `NIGHT` to alter the sun height threshold for switching from sun-based to moon-based lighting.
2. Adjust `MOONLIGHT` to change the baseline intensity of the moon's effect.
3. Update the `Smooth.step` parameters in `CloudColoring.source` if the transition curves need modification.

## Contracts & pitfalls
- The `plain` method assumes `horizon` and `sun` are array-like structures where indices 0, 1, and 2 correspond to R, G, B components used by the `each` helper.
- `CloudColoring.source` relies on `sun[1]` and `moon[1]` being valid height values for the `Smooth.step` function to operate correctly.
- The `lit` method's `dark` factor calculation assumes `weather` is within a range where `Math.max(weather - 0.5, 0)` yields meaningful results for atmospheric attenuation.

## Configuration
No configuration.
