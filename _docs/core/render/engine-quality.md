## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **EngineQuality** | [src/core/render/engine-quality.ts](/src/core/render/engine-quality.ts) |

This component centralizes the definition and management of rendering quality levels within the engine. It defines various presets (`QualityPreset`) that dictate rendering parameters across different aspects of the scene, such as pipeline settings and terrain behaviour. It provides mechanisms to apply these presets, allowing for both fixed quality settings and dynamic overrides from external sources like editor previews or game options menus.

Architecturally, `EngineQuality` acts as a global state manager and configuration service for rendering fidelity. It holds static properties (`host`, `current`) that allow readers to combine scene-specific settings with host overrides before applying them. It interacts with other rendering components by providing the necessary parameters derived from the defined presets, such as those found in [ShadowFilter](/src/core/render/shadows.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ShadowMapSize` | Enum | Defines discrete sizes for shadow atlases (Small, Medium, Large). |
| `RenderQuality` | Enum | Defines predefined quality presets (Low, Medium, High, Ultra). |
| `QualityOverrides` | Interface | Defines optional parameters that can override a scene's default settings, used by the host. |
| `PipelineQuality` | Interface | Defines the rendering pipeline specific settings for a quality preset. |
| `TerrainQuality` | Interface | Defines the terrain-specific behaviour settings for a quality preset. |
| `QualityPreset` | Interface | Aggregates `PipelineQuality` and `TerrainQuality` into a complete quality configuration. |
| `QUALITY_PRESETS` | Constant | A read-only record mapping every `RenderQuality` to its full `QualityPreset`. |
| `qualityPreset` | Function | Retrieves a specific `QualityPreset` based on the provided `RenderQuality`, defaulting to `High` if the input is unknown. |
| `EngineQuality.host` | Static Property | Stores host-applied quality overrides, which are never saved with a scene. |
| `EngineQuality.current` | Static Property | Stores the current scene's rendering details, typically set per frame. |
| `EngineQuality.DEFAULT_DETAIL_DISTANCE` | Static Readonly | The default terrain detail distance in meters used when no scene or host value is present. |
| `EngineQuality.scale` | Static Method | Calculates a final value by multiplying the input `value` by the host's multiplier for the given `key`, or returning the `value` if no override exists. |
| `EngineQuality.pick` | Static Method | Selects a value from the host override (`v`) or falls back to the provided `value` if the host override is undefined or null. |
| `EngineQuality.terrainDetailDistance` | Static Getter | Returns the effective terrain detail distance, prioritizing the host override, then the scene's current value, and finally the default. |
| `EngineQuality.resetHost` | Static Method | Clears all values from the `EngineQuality.host` override object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component relies on combining static configuration data (`QUALITY_PRESETS`) with dynamic state management (`EngineQuality.host` and `EngineQuality.current`). The core logic involves applying arithmetic (multiplication via `scale`) or selection (via `pick`) rules when merging scene values with host overrides. The `terrainDetailDistance` getter implements a specific precedence logic: Host Override $\rightarrow$ Scene Current $\rightarrow$ Default Constant.
- **Side Effects:** Mutates global static state via `EngineQuality.host` (set/reset) and reads from global static state via `EngineQuality.current`.
- **Error Handling:** The `qualityPreset` function uses the nullish coalescing operator (`??`) to ensure that if an invalid `RenderQuality` is passed, it safely defaults to `QUALITY_PRESETS[RenderQuality.High]`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [ShadowFilter](/src/core/render/shadows.ts)