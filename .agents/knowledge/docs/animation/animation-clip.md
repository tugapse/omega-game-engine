# AnimationClip (`src/animation/animation-clip.ts`)

This file defines the structure and logic for representing and sampling skeletal animation data, including keyframe interpolation methods.

## Look here to
- How do I calculate the total duration of an `AnimationClip` given its channels?
- Where is the logic to find the correct keyframe index for a given time `t`?
- How is the interpolated value calculated for a specific `AnimatedProperty` (translation, rotation, scale)?
- What is the difference in calculation between 'LINEAR' and 'CUBICSPLINE' interpolation?
- How do I determine the size (3 or 4 components) of a property being animated?

## Not here
- The overall animation system orchestration: handled by the main index ([index.md](/index.md)).
- The specific implementation details of quaternion math: relies on `gl-matrix` utilities.

## How it works
### Calculating Clip Duration
1. Iterate over all `AnimationChannel`s in the input array.
2. For each channel, check if `c.times` has elements.
3. Update the maximum duration `d` by comparing it with the last element of `c.times`.
4. Return the final maximum duration `d`.

### Sampling a Channel Value
1. Call `findKey(times, t, hint)` to determine the key index `i` at or before time `t`, using the provided `hint` for optimization.
2. Check if `interpolation` is 'STEP' or if `i` is at the end/start of the times array; if so, copy the value from key `i` to `out` and return `i`.
3. If interpolation is 'CUBICSPLINE':
    a. Calculate normalized time `s` between key `i` and key `i+1`.
    b. Apply Hermite spline formulas using values and tangents derived from the channel data.
    c. If the property is 'rotation' (size 4), call `normalize4(out)`.
    d. Return `i`.
4. If interpolation is 'LINEAR':
    a. Calculate normalized time `s` between key `i` and key `i+1`.
    b. If property is 'rotation' (size 4), use `quat.slerp` between the quaternions at keys `i` and `i+1` using `s`, and store the result in `out`.
    c. If property is not 'rotation', perform linear interpolation between the values at keys `i` and `i+1` using `s`.
    d. Return `i`.

## Changing it
### Adjusting Interpolation Logic
1. Modify the logic inside `sampleChannel` where `interpolation === 'CUBICSPLINE'` is true to change the spline calculation.
2. If changing the spline, ensure the input data structure (`AnimationChannel`) correctly provides the necessary tangent data (in-tangent, value, out-tangent).
3. If changing the linear interpolation, modify the calculation within the `else` block of the `if (cubic)` check in `sampleChannel`.

### Changing Property Component Size
1. Modify the `componentCount` function to return a different value for a specific `AnimatedProperty`.
2. If changing the component size, verify that `sampleChannel` correctly adjusts `size`, `stride`, and `offset` calculations.

## Contracts & pitfalls
- `findKey` relies on `times` being sorted ascendingly.
- `sampleChannel` assumes that if `interpolation` is 'CUBICSPLINE', the `values` array contains tangents structured as `[P0, M0, P1, M1, ...]`.
- Quaternion interpolation (`slerp`) in `sampleChannel` assumes the input quaternions are valid and that the result must be normalized if the property is 'rotation'.
- The `hint` parameter in `findKey` and `sampleChannel` is intended for O(1) lookups on subsequent frames; incorrect usage can degrade performance to O(N).

## Configuration
No configuration.
