# QualityProfiles (`src/core/render/quality-profiles.ts`)

This file manages named quality level profiles that override scene-specific rendering settings for a project, determining the active quality settings for the entire rendering pipeline.

## Look here to
- How do I set a global quality profile for the game to use in the next frame?
- Where is the logic to determine the suggested quality profile based on the device's GPU?
- How should I parse a JSON configuration file to load `QualityProfileSet`?
- What are the valid ranges or choices for specific rendering parameters like `renderScale` or `shadowMapSize`?

## Not here
- The definition of `EngineQuality` or `QualityOverrides` is in [core/render/engine-quality.md](/src/core/render/engine-quality.md).
- The logic for suggesting quality based on the WebGL context is in [core/render/render-pipeline.md](/src/core/render/render-pipeline.md).
- The specific implementations of `ShadowMapSize`, `ReflectionQuality`, and `CloudQuality` are imported from sibling files.

## How it works
### Loading Profiles
1. Call `QualityProfiles.load(set)` to set the project's `QualityProfileSet` (the source of truth) and reset the active profile to `null`.
2. Call `QualityProfiles.read(value)` to parse an unknown input (`value`) into a `QualityProfileSet`, handling JSON parsing and validation.

### Determining Suggested Profile
1. Call `QualityProfiles.suggested(gl)` which checks if `RenderPipelineSettings.suggestedQuality(gl)` returns `RenderQuality.Low`.
2. If low, it returns `QualityProfiles.set.mobile`; otherwise, it returns `QualityProfiles.set.desktop`.

### Activating a Profile
1. Call `QualityProfiles.use(name)` to activate a profile by name.
2. It finds the matching profile in `QualityProfiles.set.profiles`.
3. If found, it sets `EngineQuality.host` to a copy of the profile's `overrides` and sets `QualityProfiles.active` to `name`.
4. Returns `false` if `name` is not `null` but no matching profile exists.

## Changing it
### Adding a new rendering parameter to profiles
1. Define the new parameter in `NUMBERS` or `CHOICES` within `src/core/render/quality-profiles.ts`.
2. Ensure the new parameter key is added to the `SWITCHES` array if it is a boolean switch.
3. Update any consuming code that relies on the structure of `QualityOverrides`.

## Contracts & pitfalls
- `QualityProfiles.set` is static and holds the entire project's profile definitions; modifications must go through `load()` or `read()`.
- `EngineQuality.host` is globally set by `QualityProfiles.use()` and applies to all scenes until another profile is used.
- `QualityProfiles.readOverrides` strictly validates input: numeric values are clamped to `[min, max]` defined in `NUMBERS`, and choices must match those in `CHOICES`.
- The `suggested` method relies on `RenderPipelineSettings.suggestedQuality` to correctly identify weak GPUs.

## Configuration
No configuration.
