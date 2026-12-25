# SkyboxRenderer (`behaviours/renderer/skybox-renderer.ts`)

This file implements `SkyboxRenderer`, a specialized behaviour that renders a large cube using a cubemap texture to simulate a skybox environment.

## Look here to
- How to change the default scale of the skybox when it initializes.
- Where to modify the light intensity settings for the skybox.
- How to ensure the skybox is centered relative to the camera's view matrix.
- How to hook into the rendering pipeline to draw cloud shadows or fog effects.
- What properties control whether the skybox illuminates the scene (`lightsScene`).

## Not here
- The definition of the underlying cube geometry: `CubePrimitive` ([primitives/cube-primitive.md]).
- The specific shader logic for skybox rendering: `SkyboxShader` ([shaders/skybox-shader.md]).
- The logic for loading cubemap textures: `Resources.for(this._gl).getWhiteCubemap()` ([core/resources/resources.md]).
- The structure for saving/loading the renderer state: `JsonSerializedData` ([interfaces/json-serialized-data.md]).

## How it works
### Initialization Flow
1. `SkyboxRenderer` is instantiated, calling `createDefaultSkybox()`.
2. `createDefaultSkybox()` sets `this.mesh.meshData` to a `CubePrimitive`, creates a `SkyboxMaterial`, initializes `SkyboxShader`, sets `renderLayer` to `RenderLayer.SKYBOX`, and asynchronously loads the white cubemap into the material.
3. `initialize()` is called, which sets the skybox transform to a local position of (0, 0, 0) and a local scale of (1000, 1000, 1000) if `this.transform` exists.
4. `draw()` is called, which first calls `setGlSettings()` (culling front faces, setting depth to LEQUAL), then `setCameraMatrices()` (calculating MVP matrix without translation), then `setShaderVariables()`, and finally calls `super.draw()`.

### Setting Shader Variables Flow
1. `setShaderVariables()` checks if `this.shader` is an instance of `SkyboxShader`.
2. If it is, it updates `this.shader.time` and calls `followLight(this.shader)` to orient the sun based on the scene's directional light.
3. It then calls `super.setShaderVariables()`, followed by `setGlSettings()` and `setCameraMatrices()`.

### Fog/Shadow Drawing Flow
1. `bindFogSky()` checks if the shader is a `SkyboxShader`, updates its time and follows the light, and returns the result of `this.shader.bindFogSky()`.
2. `drawCloudShadow(eye)` checks if the shader is a `SkyboxShader` and delegates the call to `this.shader.drawCloudShadow(eye)`.
3. `drawCloudVolume(eye, frame)` checks if the shader is a `SkyboxShader` and delegates the call to `this.shader.drawCloudVolume(eye, frame)`.

## Changing it
### Adjusting Skybox Scale
1. Modify the hardcoded scale values (1000, 1000, 1000) within the `initialize()` method's call to `this.transform.setLocalScale()`.
2. If the scale needs to be configurable, introduce a new public property on `SkyboxRenderer` and update `fromJson` to read it.

### Changing Light Following Logic
1. Modify the `followLight(shader: SkyboxShader)` method to change how the directional light is found (e.g., searching for a different type of light in `this.parent?.scene?.lights`).
2. If the logic needs to be conditional, introduce a new configuration flag and check it at the start of `followLight`.

## Contracts & pitfalls
- The skybox rendering relies on `Camera.mainCamera` being available and having valid `viewMatrix` and `projectionMatrix` when `setCameraMatrices()` is called.
- The skybox is specifically configured to cull front faces (`_gl.cullFace(this._gl.FRONT)`) and use `LEQUAL` depth, which is critical for correct sky rendering.
- `followLight` assumes the scene contains at least one active `DirectionalLight` if `this.material?.atmosphere` is set.
- When deserializing (`fromJson`), if `mainTex` is missing, it defaults to the white cubemap obtained via `Resources.for(this._gl).getWhiteCubemap()`.

## Configuration
No configuration.
