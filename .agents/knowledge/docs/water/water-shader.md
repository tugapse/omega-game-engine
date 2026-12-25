# WaterShader (`src/water/water-shader.ts`)

This class extends `LitShader` to define the specific rendering logic, uniforms, and data loading for water surfaces, utilizing a `WaterBehaviour` instance to drive its appearance.

## Look here to
- How to pass specific water properties (like `reflectionSource` or `waves`) into the shader uniforms?
- Where are the shader source URIs for water defined?
- How to modify the shader's inputs based on the `WaterBehaviour` state?
- What values are used for `u_sceneColor`, `u_sceneDepth`, and `u_smallDepth`?

## Not here
- The definition of the underlying rendering context or quality settings ([core/render/engine-quality.md](/core/render/engine-quality.md)).
- The structure of the scene copy data ([core/render/scene-copy.md](/core/render/scene-copy.md)).
- The base implementation of the shader class ([shaders/lit-shader.ts](/shaders/lit-shader.ts)).

## How it works
### Initialization
1. The `WaterShader` constructor is called, inheriting from `LitShader` and initializing a `LitMaterial`.
2. `vertexUri` and `fragUri` are set using specific water definitions from `ShaderSources.vertex.water` and `ShaderSources.frag.water`.
3. `shareProgram` is set to `true`.

### Loading Shader Data
1. `loadDataIntoShader` is executed, first calling `super.loadDataIntoShader()`.
2. Uniforms related to the scene copy (`u_sceneColor`, `u_sceneDepth`, `u_smallDepth`) are set using constants from `SCENE_COPY_UNITS`.
3. `u_mirrorSteps` is set based on `w.reflectionSource` against `EngineQuality.mirrorSteps`.
4. `u_reflectsSky` is set based on the boolean `w.reflectsSky`.
5. Wave data (`w.waves.packed`) is loaded into the `u_waves` uniform if present.
6. Various water properties (`u_waveCrest`, `u_cell`, `u_shallowColor`, `u_deepColor`, `u_body`, `u_reflectionColor`, `u_shine`, `u_foamColor`, `u_foam`, `u_crestFoam`) are set using methods from the `WaterBehaviour` instance (`w`).

## Changing it
### Adjusting Wave Uniforms
1. Modify the logic within `loadDataIntoShader` to change how `waves` is retrieved (e.g., changing the fallback from `u_waves` to another uniform name).
2. Ensure the corresponding `WaterBehaviour` property (`w.waves`) is updated to provide the new packed data.

### Changing Scene Copy Inputs
1. Update the constant values within `SCENE_COPY_UNITS` in [core/render/scene-copy.ts](/core/render/scene-copy.ts) if the required scene copy data changes.
2. Modify the `loadDataIntoShader` method to use a different uniform name or calculation for `u_sceneColor`, etc.

## Contracts & pitfalls
- The `WaterBehaviour` instance passed to the constructor must contain all necessary properties (`reflectionSource`, `waves`, `shallowColor`, etc.) for `loadDataIntoShader` to execute without errors.
- The shader relies on `SCENE_COPY_UNITS` providing valid uniform locations for scene data.
- The `u_waves` uniform expects an array of 4-component vectors (`w.waves.packed`).
- The `WaterShader` assumes the existence of `LitMaterial` and `LitShader` implementations for its base functionality.

## Configuration
No configuration.
