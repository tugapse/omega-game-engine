# PropEntries (`src/terrain/prop-entries.ts`)

This file manages the definition, loading, scaling, and selection logic for terrain prop entries, determining how well a specific prop fits a given location based on terrain properties.

## Look here to
- How to calculate the reference size factor (`unit`) for a prop based on its footprint and terrain dimensions?
- What is the process for safely loading raw prop data from a scene into typed `TerrainPropEntry` objects?
- How to determine the suitability score (`fit`) of a prop entry given ground height and slope?
- How to randomly select a prop entry based on its calculated fit and inherent weight?

## Not here
- The definition of a prop's properties: detailed in [props/prop-set.ts](/props/prop-set.md).
- The mathematical smoothing function used for height/slope fading: detailed in [core/smooth.ts](/core/smooth.md).
- The global constant defining the maximum number of entries: `MAX_PROP_ENTRIES` is defined here but used across the module.

## How it works
### Reading raw data into entries
1. Input `raw` (unknown) is checked to ensure it is an array.
2. The code iterates over each element `e` in `raw`.
3. An entry is skipped if it is not an object or lacks a non-empty `asset` string.
4. A `TerrainPropEntry` is constructed, applying validation: `weight` is clamped to $\ge 0$, `layers` are filtered to be valid indices ($0-7$), and `size` defaults to $[0.8, 1.2]$ if invalid.
5. Optional fields like `heights` and `slope` are added if present and valid.
6. The entry is added to the output array `out`, and the loop breaks if `out.length` reaches `MAX_PROP_ENTRIES`.

### Calculating prop fit score
1. The method first determines the relevant layers to check: either the `entry.layers` or the `fallback` layers.
2. It sums the corresponding weights from the input `cover` array. If the sum is zero, the fit is 0.
3. If `entry.heights` exists, the fit is multiplied by a factor derived from `Smooth.step` applied to the ground height $h$ relative to the entry's height limits, resulting in a fade factor.
4. If `entry.slope` is defined, the fit is multiplied by a factor derived from `Smooth.step` applied to the ground slope relative to the entry's slope limit.
5. The final result is clamped to a maximum of 1.

### Picking an entry based on fit and weight
1. The total weighted fit is calculated by summing $fits[k] \times entries[k].weight$ for all entries. If the total is $\le 0$, $-1$ is returned.
2. A random value $r$ scaled by the total weighted fit is used as the target pick value.
3. The code iterates through entries, subtracting the share ($fits[k] \times entries[k].weight$) from the target pick value. If the pick value drops below zero, the current index $k$ is returned.
4. A fallback loop iterates backward to ensure an entry is returned if the initial iteration fails to select one.

## Changing it
### Adjusting the maximum number of entries loaded
1. Modify the `MAX_PROP_ENTRIES` constant in this file.
2. Ensure any calling code that relies on this limit is aware of the change.

### Changing the default size of a newly created entry
1. Modify the default values in `PropEntries.create` for `size: [0.8, 1.2]`.
2. Update any tests that assert the default size of a new entry.

## Contracts & pitfalls
- Input `raw` for `PropEntries.read` must be an array to avoid returning an empty array immediately.
- The `layers` array in `TerrainPropEntry` must contain integers between 0 and 7 inclusive for correct behavior in `PropEntries.fit`.
- `PropEntries.fit` relies on `Smooth.step` from [core/smooth.ts](/core/smooth.md) to correctly handle height/slope fading; changes to that function will alter fit behavior.
- `PropEntries.pick` assumes that `fits` and `entries` arrays are of equal length.

## Configuration
No configuration.
