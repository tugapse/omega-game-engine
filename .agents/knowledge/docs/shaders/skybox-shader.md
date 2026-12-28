# SkyboxShader (`src/shaders/skybox-shader.ts`)

This file implements the `SkyboxShader`, which is responsible for rendering the skybox, incorporating complex atmospheric, cloud, sun, moon, and star effects based on the associated `CubemapMaterial`.

## Look here to
- How to enable or disable specific sky features like `ATMOSPHERE`, `SUN`, `MOON`, or `CLOUDS` in the shader compilation.
- The flow for loading all sky data (atmosphere, panorama, clouds, sun/moon/stars) into the shader uniforms during `loadDataIntoShader`.
- How to calculate the horizon color, which depends on the material's atmosphere settings.
- How to draw the cloud shadow layer using `drawCloudShadow` given an eye position.
- How to update the cloud dome simulation (`drawCloudVolume`) based on frame time and camera position.

## Not here
- The definition of the `CubemapMaterial` or `SkyboxMaterial` itself.
- The implementation details of individual sky components like `Atmosphere` ([sky/atmosphere.md](/sky/atmosphere.md)) or `CloudDome` ([sky/cloud-dome.md](/sky/cloud-dome.md)).
- The specific uniform locations used in the shader, which are referenced via `ShaderUniformsEnum`.

## How it works
### Initialization Flow
1. `initialize()` sets the fragment and vertex shader URIs to `ShaderSources.frag.skybox` and `ShaderSources.vertex.skybox`, sets `shareProgram` to true, and defines features based on the instance's state.
2. `loadDataIntoShader()`:
    a. Checks for and loads the `material.mainTex` if not loaded.
    b. If features have changed, it calls `recompile()`.
    c. Calls `use()` to activate the program.
    d. Loads atmosphere data (`loadAtmosphere`) if `material.atmosphere` exists, using the sun's vertical direction.
    e. Loads panorama data (`loadPanorama`) if `_panorama` exists.
    f. Sets the horizon color uniform.
    g. Loads sun, moon, and cloud data using their respective methods, passing the normalized sun direction.
    h. Loads star data using the sun's vertical direction.
    i. Releases resources.

### Rendering Flow (Drawing)
1. `bindFogSky()`: If `material.atmosphere` exists, it updates the atmosphere and binds all necessary atmosphere textures for fog rendering, returning a `FogSky` object.
2. `drawCloudShadow(eye)`: If atmosphere and clouds are enabled, it calculates and returns a `CloudShadowMap` instance updated with current parameters.
3. `drawCloudVolume(eye, frame)`: If `hasVolume` is true, it steps the `CloudDome` simulation using the current frame time and camera position.

### Data Loading Flows
- `loadAtmosphere(sunUp)`: Updates the internal `_atmosphere` object and binds the `AtmosphereTexture` to the appropriate units, setting air tint and night color uniforms.
- `loadSun(direction)`: Sets uniforms for sun color, size, direction, and glow based on the `sun` configuration object.
- `loadMoon(sun)`: Sets uniforms for moon color, size, phase, and direction; conditionally calls `loadLitMoon` if atmosphere is present.
- `loadClouds(sunDirection)`: If atmosphere is absent, it calculates plain cloud lighting and sets corresponding uniforms; otherwise, it calls `loadCloudLayers`.
- `loadCloudLayers(sun)`: If atmosphere is present, it calculates cloud lighting using `CloudColoring.lit`, binds `CloudMap`, and sets cloud movement/shape uniforms; conditionally calls `loadCloudDome`.
- `loadCloudDome(place)`: If volume is active, it updates the `CloudDome` view and binds its transformation uniforms.
- `loadStars(sunHeight)`: Sets uniforms for star intensity, rotation, and twinkle based on the sun's height.

## Changing it
### Modifying Cloud Volume Behavior
1. Adjust the logic within `drawCloudVolume` to change the required `EngineQuality` threshold for volume rendering.
2. Ensure that `hasVolume` correctly reflects the necessary state by checking `EngineQuality.clouds > CloudQuality.Flat` in `hasVolume`.
3. If changing the required quality, update the corresponding check in `core/render/engine-quality.md` if that file controls the quality levels.

### Changing Sun/Moon Interaction in Atmosphere
1. Modify `placeSun(direction)` to alter how the returned `{ color, horizon }` is calculated, potentially changing the reliance on `this._atmosphere.sunlight`.
2. Update `loadLitMoon` to use a different light calculation from `this._atmosphere.sunlight` if the sun's light contribution needs adjustment.

## Contracts & pitfalls
- The `time` property must be updated externally before rendering to ensure clouds and stars move correctly.
- `loadDataIntoShader` relies on `this.material` being present; if it is null, the method returns early.
- `loadCloudLayers` requires the camera's world position (`Camera.mainCamera?.transform.worldPosition`) to be available for cloud placement.
- The `horizon` getter relies on `this.material.atmosphere` being present to use atmospheric calculations; otherwise, it falls back to material constants.
- The `withoutSunDisc` flag directly controls the uniform value for `U_USE_SUN` (1 or 2).

## Configuration
No configuration.
