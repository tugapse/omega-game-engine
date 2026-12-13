# SunBehaviour (`src/behaviours/sun-behaviour.ts`)

This file controls the simulation of the sun's position, color, and the overall day/night cycle within the scene, managing dynamic lighting and skybox visuals.

## Look here to
- How to modify the speed or range of the day/night cycle using `dayCycleSettings`?
- Where to adjust the specific times for sunrise, noon, sunset, or night?
- How to enable or configure the moon simulation using `moon` settings?
- How to change the visual appearance of the sun or clouds in the skybox?
- What logic controls the transition between day and night lighting strength?

## Not here
- The definition of the `SkyboxRenderer` component itself ([behaviours/skybox-renderer.md](/behaviours/skybox-renderer.md)).
- The structure of the `DirectionalLight` entity ([entities/lights/directional-light.md](/entities/lights/directional-light.md)).
- The implementation details of color interpolation ([core/color.md](/core/color.md)).

## How it works
### Initialization
1. `initialize()`: Attempts to find or create the `SkyboxRenderer` within the parent scene.
2. Calls `update(0)` to set initial state.
3. Calls `super.initialize()` to complete setup.

### Main Update Loop
1. `update(elapsed)`: Calls `updateTime(elapsed)` to advance time and moon phase.
2. Finds the primary `DirectionalLight` in the scene.
3. Calls `updateOrCreateMoonLinght()` to ensure the moon light exists if configured.
4. Calls `updateSunPosition()` to place the sun and moon lights in 3D space based on time.
5. Calls `updateLightColor()` to calculate and apply color transitions and shadow strengths.

### Time and Phase Progression
1. `updateTime(elapsed)`: Increments `dayCycleSettings.timeOfDay.value` based on `dayCycleSettings.speed.value`.
2. Loops `timeOfDay` between 0 and 24.
3. If `moon.show` is true, increments `moon.phase.value` based on `moon.phaseSpeed`.
4. Loops `phase` between 0 and 1.

### Light and Skybox Update Flow
1. `updateLightColor()`: Calls `getInterpolationData()` to determine the current color and delta based on `timeOfDay`.
2. Uses `clampedDelta` to interpolate `light.color` between defined day/night colors.
3. Calculates `sunAlpha` based on proximity to sunrise/sunset fade zones.
4. If `moonLight` exists, adjusts both sun and moon light alphas based on the time transition.
5. Calls `_calculateShadowStrength()` to set `light.shadowStrength`.
6. Calls `updateSceneColors()` to set scene fog/clear color.
7. Calls `updateSkybox()` to pass color and position data to the renderer.
8. `updateSkybox()`: If `SkyboxRenderer` is found, calls `_updateSkyboxShaderVariables()`.
9. `_updateSkyboxShaderVariables()`: Updates shader uniforms for sky color, horizon color, sun/moon positions, and cloud/star properties.

## Changing it
### Adjusting Day/Night Transition Timing
1. Modify values in `hours` object (e.g., `sunrise`, `sunset`) to shift the cycle points.
2. Adjust `dayCycleSettings.speed.value` to change how fast the time progresses.
3. If changing transition times, ensure `_calculateShadowStrength` logic correctly handles the new boundaries.

### Modifying Moon Light Behavior
1. Change `moon.useDirectionalLight` to toggle the creation/activation of the moon light.
2. Adjust `moon.phaseSpeed` to change the speed of the moon's cycle.
3. Modify `moon.earthshine` or `moon.terminatorSoftness` to alter moon appearance in the shader.

### Changing Skybox Visuals (Clouds/Stars)
1. Modify parameters within `clouds` or `stars` objects (e.g., `clouds.speed`, `stars.intensity`).
2. These changes are propagated directly to the `SkyboxShader` uniforms via `_updateSkyboxShaderVariables`.

## Contracts & pitfalls
- The `DirectionalLight` entity must exist in the scene for the update loop to function correctly.
- The `SkyboxRenderer` must be present in the scene for skybox visuals to update; the code attempts to find it if not initialized.
- The moon light's position is explicitly set opposite the sun's position (`-x, -y, -z`) in `updateSunPosition`.
- Shadow strength calculation relies on specific time boundaries defined in `hours` and `shadows.fadeDuration`.
- The moon's color interpolation relies on `light.color` during the transition phases.

## Configuration
No configuration.
