# SkyboxShader (`src/shaders/skybox-shader.ts`)

This file implements the `SkyboxShader`, which is responsible for rendering the skybox using a cubemap texture, incorporating complex atmospheric, cloud, sun, and moon effects.

## Look here to
- How to enable or disable the sun disc rendering for the skybox.
- Where to set the time variable to animate clouds and stars.
- How to configure the sun, moon, or cloud rendering features via the `sun`, `moon`, or `clouds` properties.
- How to trigger a shader recompile when features change.
- What inputs are required to calculate the horizon color for fog and lighting.

## Not here
- The definition of the underlying `Shader` class or its base initialization logic ([shaders/skybox-shader.ts](/src/shaders/skybox-shader.md)).
- The specific implementation details of atmospheric calculations ([sky/atmosphere.md](/src/sky/atmosphere.md)).
- The structure of the `CubemapMaterial` or `SkyboxMaterial` ([src/materials.md](/src/materials.md)).

## How it works
### Initialization Flow
1. `SkyboxShader.instanciate` is called with `gl` and `CubemapMaterial` to create the instance.
2. `initialize` sets `fragUri` and `vertexUri` from `ShaderSources.frag.skybox` and `ShaderSources.vertex.skybox`, sets `shareProgram = true`, and defines initial features.
3. `loadDataIntoShader` is called to prepare uniforms:
    a. It checks for `material.mainTex` and loads it if not already loaded.
    b. It checks if features have changed (`this.features.join() !== this.defines.join()`) and calls `recompile()` if so.
    c. It sets uniforms for sky noise, ground color, and exponent.
    d. It calls `loadAtmosphere` if `material.atmosphere` exists, using the sun's vertical direction.
    e. It calls `loadPanorama` if `_panorama` is available.
    f. It sets the horizon color uniform.
    g. It calls `loadSun`, `loadMoon`, and `loadClouds` using the calculated sun direction.
    h. It calls `loadStars` using the sun's vertical direction.
4. `use` ensures the correct shader program is active on the GL context.

### Cloud Volume Drawing Flow
1. `drawCloudVolume` checks `this.hasVolume` (which requires atmosphere, clouds enabled, volumetric enabled, and `EngineQuality.clouds > CloudQuality.Flat`).
2. If true, it steps the `_cloudDome` using `cloudPlace` (which uses `cloudDrift`) and `cloudSource` (which uses `_atmosphere.cloudLight`).
3. The dome is bound and uniforms are set via `loadCloudDome`.

### Fog Sky Binding Flow
1. `bindFogSky` checks for `material.atmosphere`.
2. It updates the atmosphere using `updateAtmosphere` based on the sun's vertical direction.
3. It binds the `_atmosphereTexture` for all units defined in `FOG_SKY_UNITS`.

## Changing it
### Modifying Cloud Volume Quality
1. Adjust the logic within `hasVolume` to change the condition for enabling volumetric clouds.
2. Modify the `EngineQuality.clouds` check in `hasVolume` to reference a different quality setting if needed.
3. If changing the required dome resolution, update the hardcoded values (2048 or 1024) in `drawCloudVolume`.

### Changing Sun/Moon Behavior
1. To change the default sun direction, modify the `sun.sunDirection` Vector3 in the `sun` configuration object.
2. To change moon rotation speed, modify `moon.moonRotationSpeed` in the `moon` configuration object.
3. To alter how the moon is lit by the sun, modify the logic within `loadLitMoon` or the `litBySun` flag in `moon`.

## Contracts & pitfalls
- The `placeSun` method requires a direction vector of length 1 for correct atmospheric calculations.
- `loadDataIntoShader` relies on `this.material` being present; if null, it returns early.
- The `horizon` getter relies on `material.atmosphere` being present to calculate the atmospheric horizon color; otherwise, it falls back to `material.horizonColor`.
- `loadCloudLayers` uses `Camera.mainCamera?.transform.worldPosition` as a fallback for cloud placement if the camera transform is unavailable.
- `withoutSunDisc` controls whether the sun uniform is set to 1 or 2, affecting the `U_SUN_USE` uniform.

## Configuration
No configuration.
