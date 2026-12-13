# SkyboxShader (`src/shaders/skybox-shader.ts`)

This file defines the `SkyboxShader` class, which extends `Shader` and is specialized for rendering skyboxes using a cubemap texture, managing various atmospheric and celestial parameters.

## Look here to
- How to initialize the `SkyboxShader` instance using the WebGL2 context and `CubemapMaterial`?
- Where are the specific uniform values for sun, moon, clouds, and stars defined and set?
- How to ensure the cubemap texture is loaded before its properties are passed to the shader?
- What are the specific shader source file paths used for skybox rendering?

## Not here
- The definition of the base `Shader` class or its methods.
- The structure of `CubemapMaterial` or `CubemapTexture`.
- The definitions for `Vector3`, `Color`, or `ShaderUniformsEnum`.

## How it works
### Instantiating the Shader
1. Call `SkyboxShader.instanciate(gl, material)` to create a new instance, passing the `WebGL2RenderingContext` and `CubemapMaterial`.

### Initializing Shader Sources
1. The `initialize()` method sets `this.fragUri` to `ShaderSources.frag.skybox` and `this.vertexUri` to `ShaderSources.vertex.skybox` before calling `super.initialize()`.

### Loading Data into Shader
1. The `loadDataIntoShader()` method first checks if `this.material` exists; if not, it returns.
2. It handles the `mainTex` loading: if `!this.material.mainTex.isImageLoaded`, it calls `this.material.mainTex.setGL(this.gl)` and `await this.material.mainTex.load()`. Otherwise, it calls `this.setTexture(ShaderUniformsEnum.U_MAIN_TEX, this.material.mainTex as CubemapTexture, 0)` and `this.material.mainTex.bind()`.
3. It calls `super.loadDataIntoShader()`.
4. It then sets numerous uniforms based on the properties defined in `this.sun`, `this.moon`, `this.clouds`, and `this.stars` objects, using methods like `this.setVec3()` and `this.setInt()`.
5. Finally, it calls `this.release()`.

## Changing it
### Adjusting Sun Parameters
1. Modify the `sun` object properties (`useSun`, `sunDirection`, `sunColor`, etc.) within `SkyboxShader`.
2. Ensure the corresponding uniform names (`U_SUN_DIRECTION`, `U_SUN_COLOR`, etc.) are correctly mapped in `loadDataIntoShader()`.

### Enabling Clouds
1. Set `clouds.useClouds` to `true` within `SkyboxShader`.
2. Verify that `U_USE_CLOUDS` is correctly set to 1 in `loadDataIntoShader()`.

## Contracts & pitfalls
- The `material` property must be present before `loadDataIntoShader()` is called, otherwise, the method exits early.
- The cubemap texture loading (`this.material.mainTex.load()`) must complete before the texture is bound to the shader uniform.
- The `release()` method is called at the end of `loadDataIntoShader()`, which calls `this.material.mainTex?.unBind()`.

## Configuration
No configuration.
