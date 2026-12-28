# ParticleValue (`src/particles/particle-value.ts`)

This file defines the structure and methods for determining a numerical value for a particle system based on various modes like constant, random range, or time-based curves.

## Look here to
- How to create a particle value that changes randomly between two points?
- What is the `ParticleValues.at` function used for when calculating a particle's number at a specific time?
- Where is the logic to determine the maximum possible value (`reach`) for a particle system?
- How do I define a custom curve for particle value modulation?

## Not here
- The definition of `ParticleCurvePoint` is used here but is a simple type alias.
- The specific implementation of curve interpolation is contained within `ParticleValues.height`.

## How it works
### Calculating value at time and chance
1. The entry point is `ParticleValues.at(v, time, chance)`.
2. A `switch` statement evaluates `v.mode`.
3. If `ParticleValueMode.Range`, the value is calculated as `v.min + (v.value - v.min) * chance`.
4. If `ParticleValueMode.Curve`, `ParticleValues.height(v.curve, time)` is called, and the result is multiplied by `v.value`.
5. If `ParticleValueMode.CurveRange`, it first calculates `low` using `ParticleValues.height(v.curveMin, time)`, then computes the final value using a linear interpolation between `low` and the curve height, scaled by `v.value`.
6. For `ParticleValueMode.Constant`, the static `v.value` is returned.

### Determining maximum reach
1. The entry point is `ParticleValues.reach(v)`.
2. A `switch` statement evaluates `v.mode`.
3. If `ParticleValueMode.Range`, the result is `Math.max(Math.abs(v.min), Math.abs(v.value))`.
4. If `ParticleValueMode.Curve`, it finds the maximum absolute Y-coordinate across all points in `v.curve` using `tallest(v.curve)` and multiplies it by `Math.abs(v.value)`.
5. If `ParticleValueMode.CurveRange`, it finds the maximum absolute Y-coordinate across both `v.curve` and `v.curveMin` using `tallest` and multiplies by `Math.abs(v.value)`.
6. For `ParticleValueMode.Constant`, the result is `Math.abs(v.value)`.

### Calculating curve height
1. The entry point is `ParticleValues.height(curve, x)`.
2. If the curve array is empty, it returns 0.
3. If `x` is before the first point (`x <= curve[0][0]`), it returns the first point's Y value (`curve[0][1]`).
4. It iterates through the curve points, and if `x` falls between two points (`a` and `b`), it performs linear interpolation: `a[1] + ((b[1] - a[1]) * (x - a[0])) / wide`.
5. If `x` is after the last point, it returns the last point's Y value (`curve[n - 1][1]`).

## Changing it
### Adjusting the default curve for constant values
1. Modify the `ParticleValues.constant` static method.
2. Change the default `curve` array passed to the return object.
3. Ensure the corresponding `ParticleValues.height` logic handles the new curve structure if interpolation behavior needs to change.

### Modifying how CurveRange is calculated
1. Locate `ParticleValues.at` and the `ParticleValueMode.CurveRange` case.
2. Adjust the calculation involving `low` and the height derived from `v.curve`.
3. Verify that `ParticleValues.reach` correctly reflects the change by checking the `CurveRange` case there.

## Contracts & pitfalls
- The `time` parameter in `ParticleValues.at` must be between 0 and 1 for curve calculations to behave as expected by the interpolation logic.
- `ParticleValues.height` assumes that if the curve is not empty, the first point's X coordinate is less than or equal to the last point's X coordinate, and that the curve points define a sequence where `b[0] - a[0]` (the width) is not zero for interpolation to occur between points.
- `ParticleValues.range` defaults the curve to a specific shape (`[[0, 1], [1, 1]]`, `[[0, 0], [1, 0]]`); changing this default affects the `reach` calculation for Range mode.

## Configuration
No configuration.
