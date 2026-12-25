# AnimationSampler (`src/animation/animation-sampler.ts`)

This file provides static methods for sampling animation channel values at a specific time, supporting both linear interpolation and cubic spline interpolation for properties like rotation.

## Look here to
- How to find the correct keyframe index for a given time `t` in `AnimationSampler.findKey`?
- What is the difference between 'STEP' and 'CUBICSPLINE' interpolation in `AnimationSampler.sample`?
- How to calculate the required storage size for a property, especially for quaternions?
- Where is the quaternion normalization logic implemented during sampling?

## Not here
- The definition of `AnimatedProperty` or `AnimationChannel` structures ([animation/animation-clip.md]).
- The overall system entry point or routing logic ([index.md]).

## How it works
### Finding the Keyframe Index
1. Call `AnimationSampler.findKey(times, t, hint)` to locate the index `i` of the keyframe at or immediately preceding time `t`.
2. The function handles edge cases: if `t` is before the first key or after the last key, it returns 0 or `n-1` respectively.
3. It uses an optimized binary search, leveraging the `hint` parameter for O(1) performance on subsequent frames if the hint is valid.

### Sampling the Channel Value
1. Call `AnimationSampler.sample(channel, t, out, hint)` to retrieve the value.
2. Determine the interpolation type (`cubic` or not) and calculate necessary strides/offsets based on `componentCount`.
3. If interpolation is 'STEP' or if the time is outside the key range, the value at index `i` is copied directly to `out`.
4. If 'CUBICSPLINE' is used, Hermite spline formulas are applied using values and tangents from keyframes `i` and `i+1` to calculate the interpolated result in `out`. If the property is rotation (size 4), `AnimationSampler.normalize4` is called on `out`.
5. If linear interpolation is used, values from keyframes `i` and `i+1` are linearly interpolated based on the normalized time `s`. If the property is rotation (size 4), `quat.slerp` is used to interpolate between the quaternions stored in `qa` and `qb`, and the result is written to `out`.
6. The function returns the key index `i` to be used as the `hint` for the next sample.

## Changing it
### Modifying Interpolation Logic
1. Change the logic within `AnimationSampler.sample` to support a new interpolation type.
2. Update the calculation of `stride` and `offset` if the new type requires different data layout assumptions.
3. If the new interpolation requires custom math, implement it within the `if (cubic)` block or the linear interpolation block, ensuring the output is written to `out`.
4. If the new interpolation involves quaternions, ensure `AnimationSampler.normalize4` is called if necessary.

## Contracts & pitfalls
- The `hint` parameter in `findKey` must be a valid index (0 to `n-2`) for the O(1) optimization to work correctly.
- When using 'CUBICSPLINE', the `values` array must contain tangent data structured according to the stride calculation (`size * 3` for rotation).
- For quaternion sampling (size 4), the linear interpolation path relies on `quat.slerp` which handles the shortest path, but the resulting vector must be normalized via `AnimationSampler.normalize4`.
- The `componentCount` logic assumes 'rotation' is the only property requiring 4 components; adding other 4-component properties requires updating this static method.

## Configuration
No configuration.
