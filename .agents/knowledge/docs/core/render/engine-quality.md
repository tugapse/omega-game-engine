# EngineQuality (`src/core/render/engine-quality.ts`)

This file defines the structure for rendering quality presets, manages the application of quality settings via scene defaults and host overrides, and provides static accessors for these values.

## Look here to
- How to apply a host-level quality override to a scene's rendering parameters.
- Where the predefined `Low`, `Medium`, `High`, and `Ultra` rendering presets are defined.
- How to calculate the final `terrainDetailDistance` considering both scene and host settings.
- How to apply a multiplicative or replacement override from the `QualityOverrides` interface.

## Not here
- Scene-specific rendering pipeline settings are contained within `PipelineQuality` structures, which are part of the presets.
- The overall rendering pipeline execution flow is managed elsewhere, potentially involving `engine.ts`.
- The definition of `ShadowFilter` is located in `./shadows`.

## How it works
### Determining Quality Preset
1. The function `qualityPreset(quality: RenderQuality)` is called, which looks up the requested `RenderQuality` in the `QUALITY_PRESETS` record.
2. If the quality is not found in `QUALITY_PRESETS`, it defaults to `QUALITY_PRESETS[RenderQuality.High]`.

### Calculating Final Terrain Detail Distance
1. The getter `EngineQuality.terrainDetailDistance` is accessed.
2. It first checks `EngineQuality.current?.terrainDetailDistance.value`, falling back to `EngineQuality.DEFAULT_DETAIL_DISTANCE` (150).
3. It then checks `EngineQuality.host.terrainDetailDistance`. If the host has set this override, the host value is returned; otherwise, the scene/default value is used.

### Applying Multiplier Override
1. The static method `EngineQuality.scale(value: number, key: MultiplierKey)` is called.
2. It retrieves the host override `k` for the specified `key` from `EngineQuality.host`.
3. If `k` is undefined, the original `value` is returned; otherwise, `value * k` is returned.

### Applying Choice Override
1. The static method `EngineQuality.pick<K extends ChoiceKey>(value: NonNullable<QualityOverrides[K]>, key: K)` is called.
2. It retrieves the host override `v` for the specified `key` from `EngineQuality.host`.
3. If `v` is undefined or null, the provided `value` is returned; otherwise, `v` is returned.

## Changing it
### Modifying a Quality Preset
1. Update the desired preset within the `QUALITY_PRESETS` constant structure.
2. Ensure the new values align with the expectations of `PipelineQuality` and `TerrainQuality` interfaces.
3. If the change affects how presets are selected, review the logic in `qualityPreset`.

### Changing Host Override Behavior
1. Modify the `QualityOverrides` interface to add or change fields that can be overridden.
2. Update the logic in `EngineQuality.scale` or `EngineQuality.pick` if the interaction logic (multiplication vs. replacement) needs to change for a specific key.
3. If a new override type is introduced, ensure the corresponding type definitions (`MultiplierKey` or `ChoiceKey`) are updated.

## Contracts & pitfalls
- `EngineQuality.host` is explicitly stated to be set by the host and is never saved with a scene.
- The calculation for `terrainDetailDistance` prioritizes the host override over the scene's current value, which prioritizes the default value.
- `EngineQuality.scale` relies on `MultiplierKey` types being correctly defined for all keys used in `QualityOverrides`.
- `EngineQuality.pick` relies on the input `value` being the correct non-nullable type for the chosen `ChoiceKey`.

## Configuration
No configuration.
