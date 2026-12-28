# EngineQuality (`src/core/render/engine-quality.ts`)

This file manages the rendering quality settings, providing a mechanism to combine fixed quality presets, scene-specific values, and dynamic host-level overrides.

## Look here to
- How do I change the default quality preset used when a specific `RenderQuality` is not found?
- Where is the logic to combine scene settings with host overrides for rendering parameters?
- How can I modify the base values defined in `QUALITY_PRESETS` for Low, Medium, High, or Ultra?
- What controls the effective `terrainDetailDistance` when both scene and host settings are present?
- How do I programmatically reset all host-level overrides?

## Not here
- The definition of `ShadowFilter` is located in the sibling file ([./shadows.md](/src/core/render/shadows.md)).
- The overall rendering pipeline configuration is managed by the engine core ([engine.md](/engine.md)).

## How it works
### Retrieving Reflection Quality
1. Check `EngineQuality.host.reflections`.
2. If undefined, check `EngineQuality.current?.reflections`.
3. If both are undefined, default to `ReflectionQuality.Screen`.

### Retrieving Cloud Quality
1. Check `EngineQuality.host.clouds`.
2. If undefined, check `EngineQuality.current?.clouds`.
3. If both are undefined, default to `CloudQuality.Volume`.

### Calculating Effective Terrain Detail Distance
1. Check `EngineQuality.current?.terrainDetailDistance.value`.
2. If undefined, use `EngineQuality.DEFAULT_DETAIL_DISTANCE` (150).
3. Check `EngineQuality.host.terrainDetailDistance`.
4. If the host has an override, use the host value; otherwise, use the value from step 2.

### Scaling a Numerical Value
1. Retrieve the host multiplier for the given `key` from `EngineQuality.host`.
2. If the host multiplier is undefined, return the original `value`.
3. If defined, return `value * k`.

### Picking a Choice Value
1. Retrieve the host override for the given `key` from `EngineQuality.host`.
2. If the host override is undefined or null, return the provided default `value`.
3. Otherwise, return the host override value.

## Changing it
### Adjusting a Specific Preset Value
1. Locate the desired `RenderQuality` within `QUALITY_PRESETS`.
2. Modify the nested `pipeline` or `terrain` object properties (e.g., `renderScale`, `grassDensity`).
3. Ensure any dependent systems consuming `QUALITY_PRESETS` are aware of the change.

### Implementing a Host Override for a New Parameter
1. Add the new parameter key to `QualityOverrides` and `ChoiceKey` (if applicable).
2. Update the relevant getter methods (`reflections`, `clouds`, etc.) to check for the new host property.
3. Update `EngineQuality.host` usage in any relevant logic.

### Changing the Default Detail Distance
1. Modify the constant `EngineQuality.DEFAULT_DETAIL_DISTANCE` at the top of the class.
2. Verify that any scene loading logic that relies on this default is correctly handled.

## Contracts & pitfalls
- `EngineQuality.host` is transient and is never saved with a scene; it is only active for the current frame/session.
- The combination logic for quality is: Host Override $\oplus$ Current Scene Value $\oplus$ Preset Default.
- `EngineQuality.scale` relies on the host having a multiplier; if the host key is missing, the original value is returned without modification.
- `EngineQuality.pick` requires the provided default value to match the expected type of the host override.

## Configuration
No configuration.
