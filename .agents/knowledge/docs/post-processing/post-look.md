# PostLook (`src/post-processing/post-look.ts`)

This file defines the structures and logic for various visual post-processing effects applied to rendered images, including how these effects can be mixed together.

## Look here to
- How to define the starting values for all post-processing effects using `PostLooks.effects()`.
- How to blend two sets of visual effects together using `PostLooks.mix()`.
- What the default, neutral state for all post-processing effects looks like via `PostLooks.neutral()`.
- Where the list of all available effects (`PostEffectName`) is defined.
- How to handle the mixing of multiple `ColorTableLook` entries.

## Not here
- The definition of the `Color` type or its linear interpolation (`Color.lerp`), which is in [core/color.md](/core/color.md).
- The specific implementation details of how effects are applied to a volume, as this file only defines the look parameters.

## How it works
### Creating a neutral look
1. Call `PostLooks.effects()` to get a structure containing default, zero-effect values for every defined post-processing effect.
2. Destructure `colorTable` from the result of `PostLooks.effects()`.
3. Construct the `PostLook` by spreading the remaining effects and setting `colorTables` to an empty array, returning the neutral look.

### Mixing effects
1. Call `PostLooks.mix(look, name, to, weight)` to modify an existing `look` in place.
2. If `name` is 'colorTable', delegate to `PostLooks.mixTable`.
3. Otherwise, iterate over fields in the source look (`from`).
4. For each field, determine the blending factor (`part`): it is `weight` unless the source strength is 0 (then it's 1) or the target strength is 0 (then it's 0).
5. If both source and target fields are `Color` instances, use `Color.lerp(a, b, part)` to update the field.
6. If both are numbers, update the field using linear interpolation based on `part`.

### Mixing color tables
1. Iterate over existing `tables` in the look, scaling each `table.intensity` by `1 - weight`.
2. Check if a table matching `to.texture` exists; if so, add `to.intensity * weight` to its existing intensity.
3. If no match exists and `to.texture` is set, push a new entry to `tables` with the calculated intensity.
4. Filter the tables to keep only those with intensity > 0, sort them by intensity descending, and truncate the list to `MOST_TABLES` (2).
5. Replace the original `tables` array with the kept, sorted entries.

## Changing it
### Adjusting the default values for an effect
1. Modify the initial values within `PostLooks.effects()` for the specific effect (e.g., changing `depthOfField: { intensity: 0, distance: 10, range: 4 }`).
2. Ensure any related configuration or default loading logic that consumes `PostLooks.effects()` is updated to reflect the new baseline.

### Limiting the number of active color tables
1. Change the constant `MOST_TABLES` at the top of the file.
2. This change affects `PostLooks.mixTable`, which truncates the list of active color tables to this new limit.

## Contracts & pitfalls
- The `PostLooks.mix` function modifies the input `look` object in place.
- The `PostLooks.mixTable` logic enforces a maximum of `MOST_TABLES` (currently 2) active color tables, discarding lower intensity tables.
- The `PostLooks.mix` logic for numeric fields assumes that if the source strength is 0, the field should adopt the target value (if target strength is non-zero), and vice versa, which is a specific blending contract.
- The `PostLook` structure must be respected; `colorTables` is handled separately from the main `PostEffects` structure.

## Configuration
No configuration.
