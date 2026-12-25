# Shadows2DLights (`src/sprites/shadows-2d/shadows-2d-lights.ts`)

This file calculates and structures the shadow strengths and casting lights for 2D rendering based on an array of `Light` entities.

## Look here to
- determine the maximum capacity for point and spot light shadow strengths
- see how `ShadowStrengths2D` is populated from a list of `Light` objects
- find the logic for filtering lights that actually cast shadows (`castShadows` and `shadowStrength`)
- understand how the casting light positions are derived from `Light` transforms

## Not here
- The definition of `Light` properties: see [entities/lights/light.md](/entities/lights/light.md).
- The maximum buffer sizes: see [core/render/lights-ubo.md](/core/render/lights-ubo.md).
- The definition of `EntityType`: see [../../enums](/../../enums).

## How it works
### Calculating Point and Spot Shadow Strengths
1. `ShadowStrengths2DLights.strengths` is called with a `readonly Light[]` array.
2. It initializes `point` and `spot` `Float32Array`s using `MAX_POINT_LIGHTS` and `MAX_SPOT_LIGHTS` from [core/render/lights-ubo.md](/core/render/lights-ubo.md).
3. It calls the internal `fill` function for `EntityType.LIGHT_POINT`, passing the `point` array.
4. The `fill` function filters the input `lights` for `LIGHT_POINT` types, up to the array capacity.
5. For each matching light, it checks if `light.castShadows` is true and `light.shadowStrength` is positive; if so, it sets the corresponding index in the `point` array to `Math.min(1, light.shadowStrength)`.
6. It pushes a `ShadowLight2D` object (containing position and range) to the `casting` array.
7. The process repeats for `EntityType.LIGHT_SPOT` using the `spot` array.
8. The function returns the combined `{ point, spot, casting }` structure.

## Changing it
### Adjusting Shadow Strength Calculation
1. Modify the logic inside the `fill` helper function within `ShadowStrengths2DLights.strengths` to alter how `light.shadowStrength` is clamped or used.
2. Ensure that if the calculation changes, the resulting `Float32Array` size remains compatible with the shader buffer defined in [core/render/lights-ubo.md](/core/render/lights-ubo.md).
3. If the casting light data structure needs modification, update the `ShadowLight2D` type definition in [./shadows-2d-area.md](/./shadows-2d-area.md).

## Contracts & pitfalls
- The `point` and `spot` arrays must strictly follow the order of lights as packed in the LightsUbo structure defined in [core/render/lights-ubo.md](/core/render/lights-ubo.md).
- The `casting` array contains lights that cast shadows; its contents must be consistent with the indices used in the `point` and `spot` arrays for correct shader mapping.
- The `range` property on the light must be present or default to 0 when calculating `ShadowLight2D` for spot lights.

## Configuration
No configuration.
