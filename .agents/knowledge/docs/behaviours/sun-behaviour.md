# SunBehaviour (`src/behaviours/sun-behaviour.ts`)

This file controls the simulation of the sun's movement, color, and the overall day/night cycle within the scene, managing associated lighting and skybox properties.

## Look here to
- How to adjust the speed of the day/night cycle progression (`dayCycleSettings.speed`).
- Where to modify the specific times for sunrise, noon, sunset, and night (`hours`).
- How to change the visual appearance of the sun or moon in the skybox (`sun` or `moon` settings).
- How to control the transition speed of shadows during day/night transitions (`shadows.fadeDuration`).
- How to modify the colors used for the skybox during different phases (`dayPhaseColors`).

## Not here
- The definition of the core light or entity structures ([entities/entity.ts](/entities/entity.md)).
- The logic for interpolating between colors ([core/color.ts](/core/color.md)).
- The structure for time-based numerical ranges ([core/range.ts](/core/range.md)).
- The specific shader uniforms for the skybox ([shaders/skybox-shader.ts](/shaders/skybox-shader.md)).

## How it works
### Initialization Flow
1. `initialize()` is called: It attempts to find or create the `SkyboxRenderer` instance associated with the parent scene.
2. `update(elapsed)` is called every frame: It first calls `updateTime(elapsed)` to advance the time and moon phase.
3. `updateOrCreateMoonLinght()` is called: It ensures a `DirectionalLight` named 'MoonLight' exists if `moon.useDirectionalLight` is true, activating/deactivating it as needed.
4. `updateSunPosition(light, moonLight)` is called: It calculates the sun's 3D position based on `timeOfDay` and `sunHeight`, setting the main light's transform.
5. `updateLightColor(light, moonLight)` is called:
    a. `getInterpolationData()` determines the color endpoints and the interpolation factor (`delta`) based on the current time.
    b. The main light's color is interpolated using `Color.lerp`.
    c. Sun/Moon alpha values are calculated based on time relative to sunset/sunrise fade durations.
    d. `light.shadowStrength` is set using `_calculateShadowStrength`.
    e. `updateSceneColors()` updates the scene's ambient color and fog color.
    f. `updateSkybox()` is called, which in turn calls `_updateSkyboxShaderVariables()` to pass all calculated parameters (colors, positions, toggles) to the `SkyboxShader`.

### Time and Phase Progression Flow
1. `updateTime(elapsed)` advances `dayCycleSettings.timeOfDay.value` based on `dayCycleSettings.speed` and `elapsed`.
2. It wraps `timeOfDay` between 0 and 24.
3. If `moon.show` is true, `moon.phase.value` is advanced based on `moon.phaseSpeed` and `elapsed`, wrapping between 0 and 1.

## Changing it
### Adjusting Day/Night Transition Timing
1. Modify the values in `hours` (e.g., change `sunrise: 6.0`).
2. If changing these hours breaks the interpolation logic, also review the `fadeDuration` in `shadows` to ensure transitions align correctly.
3. If the transition speed is too fast/slow, adjust `dayCycleSettings.speed.value` in `dayCycleSettings`.

### Implementing a Custom Moon Light Behavior
1. Set `moon.useDirectionalLight` to true in the component settings.
2. If the light does not exist, the `updateOrCreateMoonLinght` logic will create a `DirectionalLight` tagged 'MoonLight' and add it to the scene.
3. To change the moon's appearance, modify `moon.color`, `moon.earthshine`, or `moon.terminatorSoftness`.

### Modifying Skybox Visuals (Clouds/Stars)
1. To enable/disable clouds, change `clouds.show` and update the corresponding uniform in `_updateSkyboxShaderVariables`.
2. To change cloud movement, adjust `clouds.speed.value` or `clouds.tiling.value`.
3. To change star intensity, modify `stars.intensity.value` and ensure `stars.show` is set correctly.

## Contracts & pitfalls
- The `SunBehaviour` must be attached to an entity that has access to a `Scene` object containing a `SkyboxRenderer`.
- The main directional light passed to `update()` must be present and of type `DirectionalLight` for the simulation to function.
- The moon light's position is calculated as being exactly opposite the sun's position (`-x, -y, -z`) in `updateSunPosition`.
- Shadow strength calculation relies on precise time boundaries defined by `hours` and `shadows.fadeDuration`. Incorrect boundary values will result in incorrect shadow strength application.
- The `_updateSkyboxShaderVariables` relies on the `SkyboxShader` having specific properties (`sun`, `moon`, `clouds`, `stars`) that match the expected structure.

## Configuration
No configuration.
