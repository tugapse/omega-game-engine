# AnimationClip (`src/animation/animation-clip.ts`)

This file defines the structure and logic for representing and sampling skeletal animation data, including keyframes, interpolation methods, and calculating the final animated property values at a given time.

## Look here to
- how to calculate the total duration of an `AnimationClip` given its channels
- what the difference is between 'STEP', 'LINEAR', and 'CUBICSPLINE' interpolation for animation properties
- how to find the correct keyframe index (`findKey`) for a specific time `t`
- how to sample a single `AnimationChannel` at time `t` using `sampleChannel`
- what the structure of an `AnimationChannel` is, specifically regarding `times` and `values` arrays
- how to determine if a property requires 3 or 4 components (`componentCount`)

## Not here
- the overall system that uses these clips to drive an animator (see [index.md](/index.md)).
- the definition of the bone entity names used for targeting channels.

## How it works
### Calculating AnimationClip Duration
1. Call `AnimationClip.durationOf(channels)`: Iterate through all `AnimationChannel`s.
2. For each channel, check if `c.times` has elements.
3. Update the maximum duration `d` with the last element of `c.times`.
4. Return the maximum duration found.

### Sampling a Channel Value
1. Call `sampleChannel(channel, t, out, hint)`:
2. Determine `size` using `componentCount(channel.property)` (3 for translation/scale, 4 for rotation).
3. Determine if `cubic` interpolation is active based on `channel.interpolation`.
4. Find the key index `i` using `findKey(times, t, hint)`.
5. **If interpolation is 'STEP' or `i` is out of bounds:** Copy the value from key `i` into `out` and return `i`.
6. **If 'CUBICSPLINE':**
    a. Calculate interpolation parameters $s, s^2, s^3$.
    b. Calculate Hermite spline coefficients ($h00, h10, h01, h11$).
    c. For each component $k$, calculate the interpolated value using the formula involving $p0, m0, p1, m1$.
    d. If `size` is 4 (rotation), call `normalize4(out)`.
    e. Return `i`.
7. **If 'LINEAR' (and not 'CUBICSPLINE'):**
    a. Calculate the linear interpolation factor $s$.
    b. If `size` is 4 (rotation), use `quat.slerp` between the quaternions at keys $i$ and $i+1$, and copy the result to `out`.
    c. If `size` is 3 (translation/scale), perform linear interpolation between values at keys $i$ and $i+1$.
    d. Return `i`.

## Changing it
### Changing the interpolation method for a property
1. Modify the `interpolation` field in an `AnimationChannel` instance to use 'STEP', 'LINEAR', or 'CUBICSPLINE'.
2. If changing to 'CUBICSPLINE', ensure the `values` array for that channel contains the necessary tangent data (in-tangent, value, out-tangent) as expected by the Hermite spline calculation in `sampleChannel`.
3. If changing to 'LINEAR', ensure the `values` array contains only the positional/rotational values (not tangents).

## Contracts & pitfalls
- `findKey` relies on the `times` array being sorted ascendingly.
- `sampleChannel` assumes that if `interpolation` is 'CUBICSPLINE', the `values` array is structured to support tangents (stride calculation).
- For 'CUBICSPLINE' rotation sampling (`size === 4`), the output quaternion must be normalized by `normalize4` after calculation.
- The `hint` parameter in `findKey` is designed for O(1) forward progression; resetting it to 0 will force a binary search (O(log N)) on the next frame.

## Configuration
No configuration.
