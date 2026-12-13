# SkyboxRenderer (`src/behaviours/renderer/skybox-renderer.ts`)

This file implements `SkyboxRenderer`, a specialized behaviour that renders a large cube using a cubemap texture to simulate a skybox environment.

## Look here to
- How to change the default scale of the skybox cube (currently 1000, 1000, 1000).
- Where to find the `SkyboxMaterial` instance for external access.
- How to modify the rendering pipeline settings for the skybox (culling and depth function).
- How to adjust the camera matrix calculation to affect the skybox projection.

## Not here
- The definition of the `CubePrimitive` geometry: found in `../../primitives`.
- The logic for fetching the white cubemap texture: handled by `Resources.for(this._gl).getWhiteCubemap()` in `core/resources/resources.md`.
- The implementation of the base `MeshRendererBehaviour` methods: see `MeshRendererBehaviour`.

## How it works
### Initialization Flow
1. The `SkyboxRenderer` is instantiated, calling `createDefaultSkybox()`.
2. `createDefaultSkybox()` sets `this.mesh.meshData` to a new `CubePrimitive`, initializes `SkyboxMaterial`, and sets up `SkyboxShader`.
3. It sets `this.renderLayer` to `RenderLayer.SKYBOX`.
4. It asynchronously fetches the white cubemap texture using `Resources.for(this._gl).getWhiteCubemap()` and assigns it to `material.mainTex`.
5. `initialize()` is called, which sets the skybox transform's local position to (0, 0, 0) and local scale to (1000, 1000, 1000) if `this.transform` exists.

### Drawing Flow
1. `draw()` is called.
2. `setGlSettings()` is called to set `gl.cullFace(gl.FRONT)` and `gl.depthFunc(gl.LEQUAL)`.
3. `setCameraMatrices()` is called to calculate the MVP matrix, specifically removing translation from the camera's view matrix.
4. `setShaderVariables()` is called, which in turn calls `setGlSettings()` and `setCameraMatrices()`.
5. `super.draw()` executes the rendering.
6. `this.shader?.release()` is called to clean up the shader resources.

## Changing it
### Adjusting Skybox Scale
1. Modify the hardcoded scale values within the `initialize()` method: `this.transform.setLocalScale(X, Y, Z)`.
2. Ensure any dependent systems relying on the skybox size are updated, though this file does not show external dependency registration.

### Changing Rendering Depth Behavior
1. Modify the `protected override setGlSettings()` method.
2. Change `this._gl.cullFace(this._gl.FRONT)` or `this._gl.depthFunc(this._gl.LEQUAL)` to alter how the skybox interacts with depth testing.

## Contracts & pitfalls
- The skybox rendering relies on the existence and correct setup of `Camera.mainCamera` within `setCameraMatrices()`.
- The MVP matrix calculation in `setCameraMatrices()` explicitly zeroes out the translation components (indices 12, 13, 14) of the camera's view matrix to ensure the skybox remains centered relative to the camera's position.
- The `draw()` method calls `this.shader?.release()` after drawing, implying the shader resource must be managed/released after each draw cycle.
- The `material` getter relies on `this.shader` being initialized and having a `material` property accessible as `this.shader?.material as SkyboxMaterial`.

## Configuration
No configuration.
