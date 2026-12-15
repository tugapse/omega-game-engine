# EngineQuality (`core/render/engine-quality.ts`)

This file defines the structure and logic for managing rendering quality presets, allowing for scene-specific settings to be modified by host-level overrides.

## Look here to
- How to apply a host override to change rendering quality for a preview or game options menu.
- Where to find the predefined quality settings for Low, Medium, High, and Ultra.
- How to calculate the final effective value when a scene setting is modified by a host multiplier.
- How to retrieve the effective terrain detail distance considering scene, default, and host overrides.

## Not here
- The definition of `ShadowFilter` is located in the sibling file ([./shadows.md](/core/render/shadows.md)).
- The overall rendering pipeline execution flow is managed by the main engine logic ([engine.md](/engine.md)).
- The specific implementation of terrain or grass behaviour logic is external to this quality definition.

## How it works
### Retrieving a Quality Preset
1. Call `qualityPreset(quality: RenderQuality)` with a desired `RenderQuality`.
2. The function looks up the preset in `QUALITY_PRESETS`.
3. If the quality is not found in `QUALITY_PRESETS`, it defaults to `QUALITY_PRESETS[RenderQuality.High]`.

### Calculating Scaled Values
1. Call `EngineQuality.scale(value: number, key: MultiplierKey)`.
2. It checks `EngineQuality.host[key]` for a multiplier.
3. If the host override (`k`) is undefined, the original `value` is returned.
4. If the host override exists, the result is `value * k`.

### Determining Effective Choice Values
1. Call `EngineQuality.pick<K extends ChoiceKey>(value: NonNullable<QualityOverrides[K]>, key: K)`.
2. It checks `EngineQuality.host[key]` for an override (`v`).
3. If `v` is undefined or null, the provided `value` is returned.
4. Otherwise, the host override `v` is returned.

### Getting Effective Terrain Detail Distance
1. Access `EngineQuality.terrainDetailDistance`.
2. It first checks `EngineQuality.current?.terrainDetailDistance.value`. If present, this is the base value (`own`).
3. If `own` is null/undefined, it falls back to `EngineQuality.DEFAULT_DETAIL_DISTANCE` (150).
4. Finally, it checks `EngineQuality.host.terrainDetailDistance`. If present, the host override is returned; otherwise, `own` is returned.

## Changing it
### Adjusting a Preset Value (e.g., making Ultra shadows longer)
1. Modify the specific numerical or boolean value within the `QUALITY_PRESETS` constant for the target `RenderQuality`.
2. Ensure the change aligns with the intended behavior of the `PipelineQuality` or `TerrainQuality` interfaces.

### Implementing a New Quality Level
1. Add a new entry to the `RenderQuality` enum.
2. Define a new `QualityPreset` object matching the structure of `PipelineQuality` and `TerrainQuality` and add it to `QUALITY_PRESETS`.
3. Update the documentation/comments to reflect the new level's intended use.

## Contracts & pitfalls
- `EngineQuality.host` is never saved with a scene and is only active for the current frame/preview.
- `EngineQuality.current` is set by the render pipeline each frame and holds the scene's base settings.
- `EngineQuality.scale` assumes that if a multiplier key is present in `EngineQuality.host`, the value is a valid number for multiplication.
- `EngineQuality.pick` relies on the input `value` being the correct default if the host override is missing.
- `EngineQuality.terrainDetailDistance` defaults to `150` if neither scene data nor host overrides are present.

## Configuration
No configuration.
