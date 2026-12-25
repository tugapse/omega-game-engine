# UnlitShader (`src/shaders/unlit-shader.ts`)

This file defines the `UnlitShader` class, which extends `Shader` to handle rendering objects using an unlit material by managing color, UV transformations, and the main texture uniform.

## Look here to
- How to instantiate an `UnlitShader` using a specific `UnlitMaterial` and WebGL context.
- Where the logic resides for loading the `mainTex` asynchronously while rendering.
- What properties define this shader as capable of being used in composite shaders (e.g., water, sprites).
- How to ensure the main texture is correctly bound or replaced with a fallback texture during rendering.

## Not here
- The definition of the `UnlitMaterial` structure: see [materials/unlit-material.md](/materials/unlit-material.md).
- The specific uniform names used by the shader: see [enums/shader-uniforms.enum.md](/enums/shader-uniforms.enum.md).
- The mechanism for retrieving fallback textures: see [core/render/fallback-textures.md](/core/render/fallback-textures.md).

## How it works
### Instantiating the Shader
1. Call `UnlitShader.instanciate(gl, material)` to create a new instance, which internally calls the constructor.
2. The constructor initializes the base `Shader` using `ShaderSources.frag.default_unlit` and `ShaderSources.vertex.default`.

### Loading Data into Shader Uniforms
1. `loadDataIntoShader()` is called during rendering.
2. It first calls `super.loadDataIntoShader()`.
3. It sets `U_MAT_COLOR`, `U_UV_SCALE`, and `U_UV_OFFSET` using properties from `this.material`.
4. It checks if `this.material.mainTex` exists and if it is not loaded (`!tex.isImageLoaded` and `!this.loading`).
5. If loading is required, `this.loading` is set to `true`, the texture is set to GL context, and `tex.load()` is initiated, setting `this.loading` to `false` upon completion.
6. If the texture is loaded (`tex?.isImageLoaded`), `setTexture` binds it to `U_MAIN_TEX` at unit 0.
7. If the texture is not loaded, it actively binds the white fallback texture from `FallbackTextures` to `TEXTURE0` and sets the uniform `U_MAIN_TEX` to 0.

## Changing it
### Modifying the default fragment shader source
1. Change the source string passed to the `super` constructor, specifically replacing `ShaderSources.frag.default_unlit`.
2. Ensure any changes to the shader logic are compatible with the uniform setters (`setVec4`, `setVec2`) used in `loadDataIntoShader()`.

### Altering texture loading behavior
1. Modify the condition in `loadDataIntoShader()` that checks `!tex.isImageLoaded && !this.loading` to change when asynchronous loading is triggered.
2. If changing this logic, ensure the state management (`this.loading = true/false`) remains consistent with the `tex.load().finally(...)` callback.

## Contracts & pitfalls
- The `cutsAlpha` property relies strictly on `this.fragUri` matching `ShaderSources.frag.default_unlit`.
- Texture loading is asynchronous; during the loading phase, the shader explicitly binds a white fallback texture if the texture is not ready.
- The `release()` method must be called to unbind `this.material.mainTex` if it exists.
- The `loadDataIntoShader()` method assumes that if `this.material` is null, it should return immediately without error.

## Configuration
No configuration.
