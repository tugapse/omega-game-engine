# EngineQuality (`core/render/engine-quality.ts`)

This file defines the structure and logic for managing rendering quality presets, allowing for scene-specific settings to be overridden by host-level configurations.

## Look here to
- How to apply a host-level override to a scene's rendering settings?
- Where are the predefined quality presets (Low, Medium, High, Ultra) defined?
- How is the final `terrainDetailDistance` calculated considering scene values and host overrides?
- How to programmatically retrieve a complete `QualityPreset` for a given `RenderQuality`?
- What is the relationship between `QualityOverrides` and the actual pipeline/terrain settings?

## Not here
- The definition of the overall rendering pipeline application logic: this is handled by the engine ([engine.md](/engine.md)).
- The specific shader implementation details for shadows: these are referenced via `ShadowFilter` from [./shadows.md](/core/render/shadows.md).

## How it works
### Retrieving Reflections
1. Check `EngineQuality.host.reflections`.
2. If undefined, check `EngineQuality.current?.reflections`.
3. If still undefined, default to `ReflectionQuality.Screen`.

### Retrieving Clouds
1. Check `EngineQuality.host.clouds`.
2. If undefined, check `EngineQuality.current?.clouds`.
3. If still undefined, default to `CloudQuality.Volume`.

### Calculating Terrain Detail Distance
1. Check `EngineQuality.current?.terrainDetailDistance.value`.
2. If null/undefined, use `EngineQuality.DEFAULT_DETAIL_DISTANCE` (150).
3. Check `EngineQuality.host.terrainDetailDistance`.
4. Return the host override if present, otherwise return the value from step 2.

### Retrieving a Quality Preset
1. Use the input `quality` enum to look up the corresponding entry in `QUALITY_PRESETS`.
2. If the quality is not found in `QUALITY_PRESETS`, default to `QUALITY_PRESETS[RenderQuality.High]`.

## Changing it
### Modifying a Preset Value
1. Locate the desired `RenderQuality` key within `QUALITY_PRESETS`.
2. Update the specific field (e.g., `renderScale`, `shadowDistance`) within the corresponding `pipeline` or `terrain` object.
3. Ensure any consuming code that relies on the default behavior (e.g., if `High` is the fallback) is aware of the change.

### Changing the Host Override Behavior
1. Modify the `QualityOverrides` interface or the structure of `EngineQuality.host`.
2. If changing how `scale` works, update the logic inside `EngineQuality.scale`.
3. If changing how choices are resolved, update the logic inside `EngineQuality.pick`.

## Contracts & pitfalls
- `EngineQuality.host` is never saved with a scene and is intended for transient host overrides.
- The `scale` function relies on `MultiplierKey` being correctly defined for the host override to apply multiplication.
- `EngineQuality.pick` assumes that if a host override is present, it is a valid value for the specified `ChoiceKey`.
- `EngineQuality.current` is expected to be populated by the render pipeline each frame; if it remains null, defaults will be used.

## Configuration
No configuration.
