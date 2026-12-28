# QualityProfiles (`src/core/render/quality-profiles.ts`)

This file manages named quality profiles that override scene-specific rendering settings for a project, determining the global rendering quality for the application.

## Look here to
- How do I set the default quality profile for desktop vs. mobile devices?
- Where is the logic to parse quality profile JSON data?
- How can I force a specific quality profile to be active across all scenes?
- What are the valid numerical ranges and discrete choices for quality overrides?

## Not here
- The definition of the underlying quality settings: found in [./engine-quality.md](/src/core/render/engine-quality.md).
- The specific rendering pipeline settings: found in [./render-pipeline.md](/src/core/render/render-pipeline.md).
- Shadow budget constants: found in [./shadows.md](/src/core/render/shadows.md).

## How it works
### Loading Profiles
1. `QualityProfiles.read(value)` is called to parse input data into a `QualityProfileSet`.
2. It iterates over `json.profiles`, using `QualityProfiles.readOverrides` to process each profile's settings.
3. It determines `desktop` and `mobile` profile names by checking if the parsed profile names match the input JSON's `desktop` and `mobile` fields.
4. `QualityProfiles.load(set)` is called to set the static `QualityProfiles.set` and resets `QualityProfiles.active` to `null`.

### Determining Suggested Profile
1. `QualityProfiles.suggested(gl)` checks if `RenderPipelineSettings.suggestedQuality(gl)` returns `RenderQuality.Low`.
2. If true (weak GPU), it returns `QualityProfiles.set.mobile`; otherwise, it returns `QualityProfiles.set.desktop`.

### Activating a Profile
1. `QualityProfiles.use(name)` finds the profile matching `name` within `QualityProfiles.set.profiles`.
2. If a profile is found, it sets `EngineQuality.host` to the profile's `overrides` and sets `QualityProfiles.active` to `name`.
3. It returns `false` if `name` is not null but no matching profile exists.

## Changing it
### Modifying Profile Parsing Logic
1. Adjust the logic inside `QualityProfiles.read(value)` if the expected structure of the input JSON changes.
2. If new types of settings need to be supported, update `NUMBERS`, `CHOICES`, and `SWITCHES` constants.
3. Ensure `QualityProfiles.readOverrides` correctly handles the new data type or range validation.

### Adding a New Quality Override Setting
1. Define the new setting's constraints (range or choices) in `NUMBERS` or `CHOICES`.
2. Add the setting key to the `SWITCHES` array if it is a boolean toggle.
3. Update the consuming code (outside this file) to utilize the new setting via `QualityOverrides`.

## Contracts & pitfalls
- `QualityProfiles.read` assumes that if `value` is an object, it contains potential profile data; otherwise, it defaults to an empty set.
- `QualityProfiles.readOverrides` clamps numerical values to the defined minimum and maximum bounds in `NUMBERS`.
- `QualityProfiles.use` relies on `EngineQuality.host` being the correct target for global overrides; changing how `EngineQuality.host` is consumed elsewhere must be coordinated.
- The `suggested` method relies on `RenderPipelineSettings.suggestedQuality` to correctly identify weak GPUs based on the provided `WebGL2RenderingContext`.

## Configuration
No configuration.
