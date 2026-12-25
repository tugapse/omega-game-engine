# Smooth (`src/core/smooth.ts`)

This file provides static utility methods for performing various mathematical smoothing, clamping, interpolation, and movement calculations between numerical values.

## Look here to
- implement a smooth transition between two values without sharp corners
- create a hard-edged transition function when the target range is inverted
- calculate a value that fades in/out within a specific range
- constrain a value to stay within a [0, 1] boundary
- implement exponential decay movement towards a target rate
- ensure a value moves towards a target but never overshoots the step limit

## Not here
- Agent routing logic or state management (These are handled elsewhere in the repository.)

## How it works
### Smooth step calculation
1. Calculate normalized time `t` using `(x - a) / (b - a)`, clamping `t` between 0 and 1 using `Math.min(Math.max(..., 0), 1)`.
2. Apply the smooth curve formula: `t * t * (3 - 2 * t)`.

### Hard edge calculation
1. Check if `b <= a`. If true, return 0 if `x < a`, otherwise return 1.
2. If `b > a`, delegate to `Smooth.step(a, b, x)`.

### Band calculation
1. Calculate the left edge transition using `Smooth.edge(lo - fade, lo + fade, v)`.
2. Calculate the right edge transition using `Smooth.edge(hi - fade, hi + fade, v)`.
3. Return the product of the left edge transition and `(1 - right edge transition)`.

### Exponential follow calculation
1. Calculate the factor using `1 - Math.exp(-rate * dt)`.

### Towards movement calculation
1. If `value < target`, return the minimum of `target` and `value + step`.
2. If `value >= target`, return the maximum of `target` and `value - step`.

## Changing it
### Adjusting the smooth curve shape
1. Modify the formula inside `Smooth.step` to change the curve profile (e.g., changing `t * t * (3 - 2 * t)`).
2. Test against `Smooth.edge` to ensure boundary behavior remains consistent.

### Changing the rate of exponential decay
1. Modify the `rate` parameter logic within `Smooth.follow` if the desired decay speed needs to change relative to `dt`.
2. Ensure the calling context correctly provides `dt` (frame time).

## Contracts & pitfalls
- `Smooth.step`: If `b` equals `a`, division by zero occurs in the calculation of `t`.
- `Smooth.edge`: The hard edge logic relies on strict inequality checks (`<` or `<=`) for defining the boundaries.
- `Smooth.band`: The function relies on `Smooth.edge` for its behavior; changes there will affect this function.
- `Smooth.follow`: The result is always between 0 and 1, representing the fraction covered, regardless of `rate` or `dt`.

## Configuration
No configuration.
