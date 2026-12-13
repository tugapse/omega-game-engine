# NumberRange (`src/core/range.ts`)

This class encapsulates a numeric value, enforcing constraints defined by minimum, maximum, and step boundaries, and supports serialization/deserialization.

## Look here to
- How to ensure the `_value` stays within `_min` and `_max` when it is set.
- Where to find the logic for adjusting `_max` when `_min` is changed.
- How to serialize a `NumberRange` instance into a JSON structure.
- What happens to `_value` when `_min` or `_max` bounds are modified.

## Not here
- The definition of `JsonSerializable` is in `./json-serializable`.
- The specific logic for JSON serialization/deserialization is handled by `toJsonObject()` and `fromJson()`.

## How it works
### Initialization
1. An instance is created by passing an initial `_value`, and optional `_min`, `_max`, and `_step` defaults (0).
2. The constructor calls `super('Range')` to initialize the base `JsonSerializable` state.

### Setting Value
1. When `value` is set, the input `value` is clamped using `Math.max(this._min, Math.min(this._max, value))`, ensuring it stays within the current bounds.

### Setting Bounds
1. When `min` is set, `_min` is updated. If the new `_min` is greater than `_max`, `_max` is forcibly set to match the new `_min`. The current `value` is then re-clamped.
2. When `max` is set, `_max` is updated. If the new `_max` is less than `_min`, `_min` is forcibly set to match the new `_max`. The current `value` is then re-clamped.

## Changing it
### Modifying the clamping logic on value set
1. Change the implementation of the `set value` accessor in `src/core/range.ts`.
2. Verify that the change does not break serialization/deserialization contracts.

### Changing bound interaction logic
1. Modify the `set min` or `set max` accessor in `src/core/range.ts`.
2. Ensure that the subsequent call to `this.value = this._value` correctly re-clamps the value after the bound adjustment.

## Contracts & pitfalls
- Setting `min` or `max` automatically triggers a re-clamp of the current `value` using the existing `_value` state.
- If `_min` is set higher than `_max`, `_max` becomes equal to `_min`.
- If `_max` is set lower than `_min`, `_min` becomes equal to `_max`.
- The `value` setter strictly enforces the current `_min` and `_max` bounds.

## Configuration
No configuration.
