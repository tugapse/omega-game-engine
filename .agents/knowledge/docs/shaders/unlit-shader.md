# UnlitShader (`src/shaders/unlit-shader.ts`)

This file defines the `UnlitShader` class, which extends `Shader` to handle rendering objects using an unlit material by managing color, UV transformations, and the main texture binding.

## Look here to
- How to instantiate an `UnlitShader` given a `WebGL2RenderingContext` and `UnlitMaterial`.
- Where to modify the default fragment and vertex shader sources used by this shader type.
- How to ensure the main texture is correctly bound or replaced with a fallback texture during rendering.
- What properties of the `UnlitMaterial` (color, uvScale, uvOffset) are passed to the shader uniforms.

## Not here
- The definition of the `UnlitMaterial` itself: see [materials/unlit-material.md](/materials/unlit-material.md).
- The specific uniform names used in the shader: see [enums/shader-uniforms.enum.md](/enums/shader-uniforms.enum.md).
- The mechanism for retrieving fallback textures: see [core/render/fallback-textures.md](/core/render/fallback-textures.md).

## How it works
### Instantiating UnlitShader
1. Call `UnlitShader.instanciate(gl, material)` to create a new instance, which calls the constructor.
2. The constructor calls `super()` using default shader sources (`ShaderSources.frag.default_unlit` and `ShaderSources.vertex.default`).

### Loading Data into Shader
1. `loadDataIntoShader()` checks if `this.material` exists; if not, it returns.
2. It calls `super.loadDataIntoShader()`.
3. It sets uniforms for color (`U_MAT_COLOR`), UV scale (`U_UV_SCALE`), and UV offset (`U_UV_OFFSET`) using properties from `this.material`.
4. It checks if `this.material.mainTex` exists and if it is not loaded (`!tex.isImageLoaded`) and the shader is not currently loading (`!this.loading`).
5. If the texture needs loading, `this.loading` is set to `true`, the texture is set to the GL context, and `tex.load()` is initiated, setting `this.loading` back to `false` upon completion.
6. If the texture is loaded (`tex?.isImageLoaded`), `this.setTexture(ShaderUniformsEnum.U_MAIN_TEX, tex, 0)` is called.
7. If the texture is not loaded, it checks for the uniform location for `U_MAIN_TEX`; if found, it activates texture unit 0 and binds a white fallback texture from `FallbackTextures.get(this.gl, 'white')`.

## Changing it
### Changing the default shader sources
1. Modify the `super()` call within the constructor to use different URIs from `ShaderSources`.
2. Ensure any new shader sources are compatible with the expected uniform structure defined in `ShaderUniformsEnum`.

### Modifying texture loading behavior
1. Adjust the condition `!tex.isImageLoaded && !this.loading` within `loadDataIntoShader()` to change when texture loading is triggered.
2. If the loading logic is changed, ensure the state management (`this.loading = true/false`) is correctly updated in the `finally` block of `tex.load()`.

## Contracts & pitfalls
- The `loadDataIntoShader` method assumes that if `this.material` is present, its `color`, `uvScale`, and `uvOffset` properties are valid and accessible.
- The texture loading logic relies on `tex.load()` resolving and setting `this.loading` to `false` correctly.
- When `mainTex` is not loaded, the shader explicitly binds a white fallback texture to texture unit 0 if the uniform location exists.
- The `cutsAlpha` getter relies on `this.fragUri` matching `ShaderSources.frag.default_unlit`.

## Configuration
No configuration.
