# SunBehaviour (`src/behaviours/sun-behaviour.ts`)

This file controls the sun's position, color, and the overall day/night cycle within the scene by managing light sources and skybox rendering parameters.

## Look here to
- How to adjust the speed or range of the time of day progression (`dayCycleSettings.speed` or `dayCycleSettings.timeOfDay`).
- Where to modify the specific times for sunrise, noon, sunset, or night (`hours`).
- How to change the color palettes used for lighting (`lighColor`) or the skybox (`dayPhaseColors`).
- How to enable or disable the moon simulation using `moon.useDirectionalLight`.
- How to tune the shadow strength during day or night using `shadows`.
- Where to find the logic for calculating the sun's and moon's positions in the sky (`SunPath.sun` and `SunPath.moon`).

## Not here
- The definition of the light entities themselves: handled by [entities/lights/directional-light.ts](/entities/lights/directional-light.md) and [entities/lights/light.ts](/entities/lights/light.md).
- The structure of the scene entities: defined in [entities/entity.ts](/entities/entity.md).
- The logic for color interpolation: handled by [core/color.ts](/core/color.md).

## How it works
### Initialization Flow
1. `initialize()`: Checks for the parent scene; calls `update(0)`; calls `super.initialize()`.
2. `update(elapsed)`: Checks for parent scene; calls `super.update(elapsed)`; calls `updateTime(elapsed)`; finds the main `DirectionalLight`; calls `updateOrCreateMoonLinght()`; calls `updateSunPosition(light, this.moonLight)`; calls `updateLightColor(light, this.moonLight)`.

### Time Progression Flow
1. `updateTime(elapsed)`: Checks if the scene is running; increments `dayCycleSettings.timeOfDay.value` based on `elapsed` and `dayCycleSettings.speed.value`; wraps `timeOfDay` between 0 and 24; updates `moon.moonPhase` if `skyShader` exists.

### Sun and Moon Positioning Flow
1. `updateSunPosition(light, moonLight)`: Retrieves the sun's position using `SunPath.sun(timeOfDay, sunHeight)`; sets the `light.transform.setWorldPosition` and looks at origin for the main light; if `moonLight` exists, calls `moonPlace()` to get moon coordinates and sets the moon light's position and lookAt.
2. `moonPlace()`: Determines the moon's position using `SunPath.moon(timeOfDay, sunHeight, phase)`, where `phase` is derived from `skyShader?.moon.moonPhase` if `moon.followsPhase` is true and atmosphere is present.

### Light and Sky Color Update Flow
1. `getInterpolationData()`: Determines the current time segment (Sunrise-Noon, Noon-Sunset, etc.) based on `timeOfDay.value` and returns the corresponding start/end colors and the interpolation factor (`delta`).
2. `updateLightColor(light, moonLight)`: Calls `getInterpolationData()` to get color transitions; calculates `sunAlpha` based on time relative to `fadeDuration` around sunrise/sunset; sets `light.color` using `Color.lerp` and adjusts `moonLight.color.a` based on time segment and `transitionDelta`; sets `light.shadowStrength` via `_calculateShadowStrength()`; calls `updateSceneColors(light.color)`; calls `updateSkybox(...)`.
3. `_calculateShadowStrength(time, maxDayStrength)`: Determines shadow strength by checking the time against various fade start/end points (e.g., `sunsetFadeStart`, `sunriseFadeEnd`) and applying `Smooth.step` based on the current phase.
4. `updateSkybox(...)`: Retrieves `skyShader`; calls `_updateSkyboxShaderVariables(...)` to pass calculated colors and positions to the shader.
5. `_updateSkyboxShaderVariables(...)`: Sets `shader.followsSunBehaviour = true`; interpolates sky/horizon colors if atmosphere is absent; calculates normalized direction from `this.transform.worldPosition` and sets `shader.sun.sunDirection` and `shader.sun.sunColor`; if atmosphere is present, calculates sun/horizon color via `shader.placeSun()` and updates scene fog; sets moon direction via `this.moonPlace()`.

## Changing it
### Adjusting Day/Night Transition Timing
1. Modify the values in `this.hours` (e.g., change `sunset` from 18.5 to 19.0).
2. If changing these times affects the interpolation logic, ensure the corresponding `fadeDuration` in `this.shadows` is reviewed for consistency.
3. If the change requires a different shadow falloff, update `this.shadows.fadeDuration`.

### Modifying Skybox Appearance During Transitions
1. Change the colors in `this.dayPhaseColors` (e.g., alter `noonSkyColor`).
2. If the change requires a different interpolation curve, adjust the logic within `getInterpolationData()` to use different time boundaries or weighting.
3. If the skybox rendering relies on atmosphere, ensure `this.sun.colorFromSky` is set correctly, as this dictates if `light.color` is overridden by the shader.

### Implementing a Custom Moon Light Behavior
1. Modify the logic inside `updateOrCreateMoonLinght()` to change the conditions under which `this.moonLight` is created or activated.
2. If the moon's appearance needs to be tied to a different cycle, adjust the calculation of `phase` within `moonPlace()` or modify the `moon.phaseSpeed`.
3. If the moon should always be visible regardless of the sun, adjust the conditional logic in `updateLightColor` regarding `moonLight.color.a`.

## Contracts & pitfalls
- The `SunBehaviour` must be attached to an entity that is a `DirectionalLight` for `update()` to function correctly.
- The `skyShader` must be retrievable from the scene via `SkyboxRenderer` for time progression and color updates to work.
- The `dayCycleSettings.timeOfDay` wraps around 24.0; logic relying on absolute time must account for this wrap-around.
- If `this.moon.followsPhase` is true, the `skyShader` must have an atmosphere material for `moonPlace()` to correctly calculate the moon's phase.
- The shadow strength calculation relies on specific time boundaries (`sunsetFadeStart`, etc.); altering `this.hours` requires recalculating these boundaries manually.

## Configuration
No configuration.
