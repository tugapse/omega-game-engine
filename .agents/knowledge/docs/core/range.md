# NumberRange (`src/core/range.ts`)

This class encapsulates a numeric value, enforcing constraints via defined minimum, maximum, and step boundaries.

## Look here to
- How to ensure a value stays within the defined min/max bounds when setting it.
- Where to modify the logic for adjusting `max` when `min` is changed.
- How to serialize or deserialize the range state to/from JSON.
- What happens to the internal value when `min` or `max` bounds are adjusted.

## Not here
- Logic for determining the initial default values for `_min`, `_max`, and `_step` (handled in constructor signature).
- The definition of `JsonSerializable` (handled by the base class).

## How it works
### Initialization
1. An instance is created using `constructor` with an initial `_value`, and optional `_min`, `_max`, and `_step` defaults.

### Value Setting
1. Setting `value` uses `Math.max(this._min, Math.min(this._max, value))` to clamp the input value between the current `_min` and `_max`.

### Bound Modification
1. Setting `min` updates `_min`; if the new `_min` exceeds `_max`, `_max` is set to equal `_min`, and `this.value` is re-clamped.
2. Setting `max` updates `_max`; if the new `_max` is less than `_min`, `_min` is set to equal `_max`, and `this.value` is re-clamped.

### Serialization/Deserialization
1. `toJsonObject()` returns an object containing `min`, `max`, `step`, and `value` alongside the base `JsonSerializable` properties.
2. `fromJson(jsonObject)` populates the instance fields (`min`, `max`, `step`, `value`) from the provided JSON object.

## Changing it
### Changing the clamping logic on value set
1. Modify the implementation of the `set value` accessor in `src/core/range.ts`.
2. Verify that the new logic still respects the constraints imposed by `min` and `max` setters.

### Adjusting bound interaction on min change
1. Modify the `set min` accessor in `src/core/range.ts`.
2. Ensure that if `this._min > this._max`, the fallback `this._max = this._min` correctly triggers the re-clamping of `this.value`.

## Contracts & pitfalls
- Setting `min` or `max` automatically calls `this.value = this._value`, which re-clamps the current value to ensure it remains valid after a bound change.
- The `value` setter strictly enforces `_min` and `_max` bounds using `Math.max` and `Math.min`.
- `fromJson` assumes the input `jsonObject` contains the keys `min`, `max`, `step`, and `value`.

## Configuration
No configuration.
