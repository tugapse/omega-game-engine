# Input Action Evaluator (`src/input/input-action-evaluator.ts`)

This file provides pure, zero-allocation functions to evaluate input bindings across keyboard, mouse, and canonical controllers for specific action slots.

## Look here to
- How to check if any binding for a button action is active for a slot?
- What is the logic for determining the resulting value when multiple axis bindings conflict?
- How to read a specific digital button state from a `CanonicalControllerState`?
- How to calculate the resulting 2D vector based on multiple input sources?
- How to map friendly key names like 'space' to internal keyboard representations?

## Not here
- The definition of `ButtonBinding`, `AxisBinding`, or `Vector2Binding` structures (see `./input-actions-types`).
- The implementation details of `Keybord.isKeyDown` or `Mouse.isMouseButtonDown` (see [core/input.md](/core/input.md)).
- The structure or state of `CanonicalControllerState` (see `./switch-types`).

## How it works
### Evaluating Button Bindings
1. Iterate through the `bindings` array.
2. For each binding, check the `device` type ('keyboard', 'mouse', or 'controller').
3. If 'keyboard', check if the `targetSlot` matches `slotIndex` and if `Keybord.isKeyDown` is true for the normalized key. If true, return `true`.
4. If 'mouse', check if the `targetSlot` matches `slotIndex` and if `Mouse.isMouseButtonDown` is true for the button. If true, return `true`.
5. If 'controller', check if the slot matches (or is undefined) and if `readCanonicalButton` returns true. If true, return `true`.
6. If the loop completes without finding an active binding, return `false`.

### Evaluating 1D Axis Bindings
1. Initialize `best` value and `bestAbs` magnitude to 0.
2. Iterate through the `bindings` array.
3. For each binding, calculate a `value` based on the device:
    - Keyboard: Calculates `pos - neg` based on key states, only if the slot matches.
    - Mouse: Calculates movement/wheel value, applies sensitivity and inversion, only if the slot matches.
    - Controller: Reads canonical axis or calculates `pos - neg` from buttons, applies scaling and inversion, only if the slot matches or is undefined.
4. Compare the absolute value of the calculated `value` against `bestAbs`. If greater, update `bestAbs` and set `best` to the current `value`.
5. Return the final `best` value.

### Evaluating 2D Vector Bindings
1. Initialize `bestX`, `bestY`, and `bestMagSq` to 0.
2. Iterate through the `bindings` array.
3. For each binding, calculate an `x` and `y` component based on the device:
    - Keyboard: Calculates directional input (right-left, down-up), normalizes the vector if its length exceeds 1.
    - Mouse: Calculates movement scaled by sensitivity and inversion, only if `b.delta` is present and the slot matches.
    - Controller: Reads stick values or calculates D-pad input, normalizes the vector if its length exceeds 1.
4. Calculate the squared magnitude (`magSq`) of the current (x, y).
5. If `magSq` is greater than `bestMagSq`, update `bestMagSq`, `bestX`, and `bestY`.
6. Write the final `bestX` and `bestY` into the provided `out` structure.

## Changing it
### Modifying how keyboard input is normalized
1. Update the `normalizeKeyName` function to handle new aliases.
2. Ensure any consuming code that relies on the output of `normalizeKeyName` is tested against the new aliases.

### Changing controller axis reading logic
1. Modify `readCanonicalAxis` to include new `CanonicalAxisName` cases.
2. Update the corresponding `CanonicalControllerState` structure if necessary (outside this file).

### Adjusting 2D vector prioritization logic
1. Modify the comparison logic within `evaluateVector2Bindings` (e.g., changing from `magSq > bestMagSq` to a different metric).
2. Verify that the resulting vector normalization logic remains consistent with the X-right, Y-down convention.

## Contracts & pitfalls
- `evaluateButtonBindings` uses logical OR: if any binding evaluates to true, the function returns true immediately.
- `evaluateAxisBindings` uses "highest magnitude wins": if two bindings yield values of equal magnitude, the one encountered first in the array is kept (due to the `> bestAbs` check).
- `evaluateVector2Bindings` uses "highest magnitude wins": if two bindings yield vectors of equal magnitude, the one encountered first in the array is kept.
- Keyboard Y-axis convention is Y-down, matching canonical controller sticks.
- `readCanonicalButton` returns `false` if the controller is not connected, which is the expected default state.

## Configuration
No configuration.
