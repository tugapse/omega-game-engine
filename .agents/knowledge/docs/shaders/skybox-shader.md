# SkyboxShader (`src/shaders/skybox-shader.ts`)

This file defines `SkyboxShader`, a specialized shader responsible for rendering skyboxes using a cubemap texture and managing various atmospheric effects like sun, moon, clouds, and stars.

## Look here to
- How to configure the sun's direction, color, or size for the skybox?
- Where do I set the cloud density or speed for the skybox rendering?
- How is the cubemap texture loaded and passed into the shader uniforms?
- What are the specific uniform names for moon parameters like `moonPhase`?
- Where is the shader initialized with the correct vertex and fragment sources?

## Not here
- The core logic for rendering the skybox geometry itself (handled by the parent `Shader` class).
- The definition of `Vector3` or `Color` types (located in `../core`).
- The specific shader source code files (referenced via `ShaderSources`).

## How it works
### Instantiating the Shader
1. Call `SkyboxShader.instanciate(gl, material)` to create a new instance, passing the WebGL2 context and the associated `CubemapMaterial`.
2. The instance calls `initialize()` which sets `this.fragUri` and `this.vertexUri` using `ShaderSources.frag.skybox` and `ShaderSources.vertex.skybox` respectively, before calling `super.initialize()`.

### Loading Data into Shader
1. The `loadDataIntoShader()` method first checks if `this.material` exists.
2. If `this.material.mainTex` exists and is not loaded, it calls `this.material.mainTex.setGL(this.gl)` and awaits `this.material.mainTex.load()`.
3. If the texture is already loaded, it calls `this.setTexture(ShaderUniformsEnum.U_MAIN_TEX, ...)` and binds the texture.
4. It then sets numerous uniforms based on the properties of `this.sun`, `this.moon`, `this.clouds`, and `this.stars` objects, using methods like `this.setVec3()` and `this.setInt()`.
5. Finally, it calls `this.release()` to clean up resources.

## Changing it
### Adjusting Sun/Moon/Cloud/Star Parameters
1. Modify the properties within the `this.sun`, `this.moon`, `this.clouds`, or `this.stars` objects in `src/shaders/skybox-shader.ts`.
2. Ensure that if a new parameter is added, the corresponding uniform setting logic within `loadDataIntoShader()` is updated to call the appropriate `this.set...()` method.

## Contracts & pitfalls
- The `material` object must be present before `loadDataIntoShader()` is called, otherwise, texture loading will be skipped.
- The `setTexture` method relies on the `gl` context having the correct uniform location available via `this._shaderProgram`.
- The `release()` method explicitly unbinds `this.material.mainTex`, which must be respected during resource cleanup.

## Configuration
No configuration.
