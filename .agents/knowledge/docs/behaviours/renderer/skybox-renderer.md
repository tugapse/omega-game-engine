# SkyboxRenderer (`src/behaviours/renderer/skybox-renderer.ts`)

This file implements `SkyboxRenderer`, a specialized behaviour that renders a large cube using a cubemap texture to simulate a skybox environment.

## Look here to
- How to change the default scale of the skybox geometry when initializing the renderer.
- Where to modify the WebGL settings (culling, depth function) specifically for skybox rendering.
- How to adjust the camera matrices used for the skybox projection to keep it centered.
- What resource is used to provide the default white cubemap texture.

## Not here
- The definition of the `CubePrimitive` geometry used by the skybox.
- The implementation details of `MeshRendererBehaviour` or its base methods.
- The specific shader logic within `SkyboxShader` or `SkyboxMaterial`.

## How it works
### Initialization Flow
1. `SkyboxRenderer.instanciate(gl)` is called to create the instance.
2. The constructor calls `createDefaultSkybox()`, which sets the mesh to a `CubePrimitive`, creates a `SkyboxMaterial`, initializes `SkyboxShader`, sets `renderLayer` to `RenderLayer.SKYBOX`, and loads the white cubemap via `Resources.for(this._gl).getWhiteCubemap()`.
3. `initialize()` is called, which sets the skybox transform's local position to (0, 0, 0) and local scale to (1000, 1000, 1000) if `this.transform` exists.
4. `draw()` is called, which first calls `setGlSettings()` (culling front faces, setting depth to LEQUAL), then `setCameraMatrices()` (calculating MVP matrix without translation component from camera view), calls `setShaderVariables()`, and finally calls `super.draw()` before releasing the shader.

### Shader Variable Setup Flow
1. `setShaderVariables()` is called, which first calls `super.setShaderVariables()`.
2. It then calls `setGlSettings()` and `setCameraMatrices()` to ensure the rendering state and matrices are correct before drawing.

## Changing it
### Adjusting Skybox Scale
1. Modify the hardcoded values in `SkyboxRenderer.initialize()`: `this.transform.setLocalScale(1000, 1000, 1000);`.
2. If the scale needs to be dynamic, this logic must be moved into a method that accepts scale parameters, potentially requiring changes to the calling code that invokes `initialize()`.

### Changing Default Cubemap Resource
1. Modify the call within `createDefaultSkybox()`: `material.mainTex = await Resources.for(this._gl).getWhiteCubemap();`.
2. If a different resource is needed, the `Resources` module in `core/resources/resources.ts` must be updated to provide the alternative texture.

## Contracts & pitfalls
- The skybox rendering relies on the `Camera.mainCamera` being available and having valid `viewMatrix` and `projectionMatrix` when `setCameraMatrices()` is called.
- The `draw()` method explicitly calls `this.shader?.release()` after drawing, implying the shader program must be managed and released correctly to prevent resource leaks.
- The skybox rendering assumes the scene structure allows `this.parent.transform.modelMatrix` to be correctly calculated for MVP matrix construction.
- The `setGlSettings()` method strictly enforces `cullFace(FRONT)` and `depthFunc(LEQUAL)` for skybox rendering; altering these will change the visual effect.

## Configuration
No configuration.
