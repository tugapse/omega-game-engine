# AudioFilterPresets (`src/audio/filters/filter-presets.ts`)

This file defines and provides static access to predefined collections of `AudioFilter` instances, categorized by specific acoustic environments.

## Look here to
- How do I create a new preset for a specific sound environment?
- Where are the default settings for the 'telephone' or 'radio' filter chains?
- How can I retrieve the list of all available preset names?
- What is the structure of the filters within a preset?

## Not here
- The definition or implementation details of individual filters (e.g., `BandPassFilter` logic) are in their respective files (e.g., `./audio-filter`).
- The specific implementation of `Object.assign` is used internally to modify filter instances.

## How it works
### Creating a Preset Chain
1. The developer calls `AudioFilterPresets.create(name)`, where `name` is one of the values in `AudioFilterPreset` (e.g., 'cave').
2. This invokes the corresponding function stored in the `PRESETS` record for that `name`.
3. The function returns an array of configured `AudioFilter` instances, where each instance is created using `make` to apply specific parameter overrides (e.g., setting `frequency` or `amount`).

## Changing it
### Adding a new acoustic environment preset
1. Define a new string literal for the environment in `AudioFilterPreset` type.
2. Add a new key-value pair to the `PRESETS` record, providing a function that returns an `AudioFilter[]`.
3. Ensure the new preset function correctly instantiates and configures the necessary filters using `make`.
4. Update `AUDIO_FILTER_PRESETS` if necessary to reflect the new key.

## Contracts & pitfalls
- The `AudioFilterPreset` type strictly limits available presets to 'telephone', 'radio', 'underwater', 'behindWall', or 'cave'.
- The `make` helper function relies on the input filter type `T` having properties that can be merged via `Object.assign`.
- The `PRESETS` record maps preset names to functions that *return* the filter array, meaning the array is constructed on demand.

## Configuration
No configuration.
