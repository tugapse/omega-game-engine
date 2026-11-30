## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SunBehaviour** | [src/behaviours/sun-behaviour.ts](/src/behaviours/sun-behaviour.ts) |

This component is responsible for simulating the celestial mechanics of the sun and moon within a 3D scene. Its primary responsibility is to manage the day/night cycle by dynamically updating the position, color, and intensity of the primary directional light (the sun) and an optional secondary light (the moon). It also controls atmospheric visual elements like sky color, clouds, and stars based on the current time of day.

This behaviour acts as a central controller within the scene's behaviour system, extending [EntityBehaviour](/src/behaviours/entity-behaviour.ts). It interacts heavily with rendering components like [SkyboxRenderer](/src/behaviours/renderer/skybox-renderer.ts) and modifies the state of scene entities, specifically [DirectionalLight](/src/entities/lights/directional-light.ts) instances, to drive visual changes across the entire scene.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SunBehaviour` | Class | Controls the sun's position, color, and the day/night cycle in the scene. |
| `smoothstep` | Function | Helper for smooth (ease-in, ease-out) interpolation between 0 and 1. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component calculates the time of day using `dayCycleSettings.timeOfDay` and updates it based on elapsed time. It uses `getInterpolationData` to determine the correct color and visual parameters (light color, sky color, horizon color) based on the current time relative to predefined hours (sunrise, noon, sunset, night). The sun's 3D position is calculated by mapping the 24-hour cycle onto a tilted circular arc. The `updateLightColor` method manages complex transitions, including fading the sun's alpha and controlling the moon's light intensity based on whether the sun is above or below the horizon.
- **Side Effects:** Mutates external state by modifying the `transform` and `color` properties of attached or found `DirectionalLight` entities. It also mutates the state of the parent scene by setting `scene.clearColor` and `scene.sceneFog.color` via `updateSceneColors`, and it updates the uniforms of the [SkyboxRenderer](/src/behaviours/renderer/skybox-renderer.ts) shader via `_updateSkyboxShaderVariables`.
- **Error Handling:** The `initialize` method checks for the existence of the parent scene and attempts to find the necessary [SkyboxRenderer](/src/behaviours/renderer/skybox-renderer.ts) behaviour, falling back to searching through scene objects if the direct parent link fails. The `update` method includes checks (`if (!this.parent?.scene) return;`) to prevent runtime errors if the scene context is lost.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [EntityBehaviour](/src/behaviours/entity-behaviour.ts), [SkyboxRenderer](/src/behaviours/renderer/skybox-renderer.ts), [DirectionalLight](/src/entities/lights/directional-light.ts), [NumberRange](/src/core/range.ts), [Color](/src/core/color.ts), [SceneEntity](/src/entities/entity.ts), [EntityType](/src/enums/entity-type.enum.ts), [Vector3](/src/core/vector.ts), [SkyboxShader](/src/shaders/skybox-shader.ts), [Light](/src/entities/lights/light.ts), [JsonSerializedData](/src/interfaces/json-serialized-data.ts)