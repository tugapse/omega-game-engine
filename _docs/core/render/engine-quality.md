## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **EngineQuality** | [core/render/engine-quality.ts](/core/render/engine-quality.ts) |

This component centralizes and manages the rendering quality settings for the engine, providing a mechanism to define fixed quality presets (Low through Ultra) and allowing for dynamic, host-level overrides. Its primary responsibility is to resolve the final rendering parameters by combining a scene's inherent quality settings with any external overrides provided by a host application (like an editor or game options menu).

It functions as a core configuration service within the rendering pipeline architecture. It dictates how various rendering aspects—such as shadow resolution, detail distances, and vegetation density—are calculated. Readers of this configuration, such as the rendering system itself, consume the final resolved quality settings, which are derived by applying the logic within the [EngineQuality](/core/render/engine-quality.ts) class against the defined [QualityPreset](/core/render/engine-quality.ts) structures.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ShadowMapSize` | Enum | Defines discrete pixel sizes for shadow atlases (Small, Medium, Large). |
| `RenderQuality` | Enum | Defines the predefined quality levels for the engine (Low, Medium, High, Ultra). |
| `QualityOverrides` | Interface | Defines optional parameters that can override scene settings, used by the host. |
| `PipelineQuality` | Interface | Defines the rendering pipeline-specific settings for a quality preset. |
| `TerrainQuality` | Interface | Defines the terrain-specific settings for a quality preset. |
| `QualityPreset` | Interface | Aggregates both pipeline and terrain quality settings for a complete preset. |
| `QUALITY_PRESETS` | Constant | A read-only map containing all defined `QualityPreset` instances keyed by `RenderQuality`. |
| `qualityPreset` | Function | Retrieves a complete `QualityPreset` for a given `RenderQuality`, defaulting to `High` if the quality is unknown. |
| `EngineQuality.host` | Static Property | Stores the host-provided overrides; this state is never saved with a scene. |
| `EngineQuality.current` | Static Property | Stores the scene's current rendering details, typically updated per frame. |
| `EngineQuality.DEFAULT_DETAIL_DISTANCE` | Static Property | The default terrain detail distance in meters used when no scene or host value is present. |
| `EngineQuality.scale` | Static Method | Calculates a final scaled value by multiplying the input `value` by the host's multiplier for the specified `key`. |
| `EngineQuality.pick` | Static Method | Selects a final value, preferring the host's override if present, otherwise using the provided default `value`. |
| `EngineQuality.terrainDetailDistance` | Static Getter | Returns the effective terrain detail distance, prioritizing host overrides, then scene values, then the default. |
| `EngineQuality.resetHost` | Static Method | Clears all values stored in `EngineQuality.host`, effectively removing all host overrides. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component manages state through static properties (`host`, `current`). Quality resolution involves a hierarchy: host overrides take precedence over scene values (`EngineQuality.current`), which in turn fall back to hardcoded defaults (`EngineQuality.DEFAULT_DETAIL_DISTANCE`). Specific helper methods like `scale` and `pick` implement the logic for applying multiplicative or replacement overrides defined in `QualityOverrides`.
- **Side Effects:** Mutates global static state (`EngineQuality.host` and `EngineQuality.current`) when `EngineQuality.host` is set or `EngineQuality.resetHost()` is called.
- **Error Handling:** The `qualityPreset` function uses the nullish coalescing operator (`??`) to ensure that if an invalid `RenderQuality` is passed, it safely falls back to `QUALITY_PRESETS[RenderQuality.High]`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [./shadows](/core/render/shadows.md)