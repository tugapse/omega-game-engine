# UnlitShader (`src/shaders/unlit-shader.ts`)

This file defines the `UnlitShader` class, which extends `Shader` to specifically handle rendering materials that do not involve lighting calculations, managing uniforms for color, UV transformations, and the main texture.

## Look here to
- How to instantiate `UnlitShader` given a `WebGL2RenderingContext` and `UnlitMaterial`.
- Where to set the material's color, UV scale, and UV offset into the shader uniforms.
- How the shader handles the case where `material.mainTex` is loading asynchronously.
- What happens when the main texture is not yet loaded during `loadDataIntoShader`.
- How to release resources associated with the `UnlitShader` instance.

## Not here
- The definition of `ShaderUniformsEnum` values: See [enums/shader-uniforms.enum.md](/enums/shader-uniforms.enum.md).
- The structure and properties of `UnlitMaterial`: See [materials/unlit-material.md](/materials/unlit-material.md).
- The base `Shader` class implementation details: See [shaders/shader.md](/shaders/shader.md) (implied by inheritance).

## How it works
### Instantiating UnlitShader
1. Call `UnlitShader.instanciate(gl, material)` to create a new instance.
2. The constructor calls `super()` using `ShaderSources.frag.default_unlit` and `ShaderSources.vertex.default`.

### Loading Data into Shader
1. Check if `this.material` exists; if not, exit.
2. Call `super.loadDataIntoShader()`.
3. Set `U_MAT_COLOR` using `this.material.color.toVec4()`.
4. Set `U_UV_SCALE` and `U_UV_OFFSET` from `this.material.uvScale.vector` and `this.material.uvOffset.vector`.
5. Check if `this.material.mainTex` exists and is not loaded, and `this.loading` is false:
    a. Set `this.loading = true`.
    b. Call `tex.setGL(this.gl)`.
    c. Initiate `tex.load()` and set `this.loading = false` upon completion.
6. If `tex?.isImageLoaded` is true, set `U_MAIN_TEX` using `this.setTexture(ShaderUniformsEnum.U_MAIN_TEX, tex, 0)`.
7. If `tex?.isImageLoaded` is false, locate `U_MAIN_TEX` uniform location and bind a white texture to texture unit 0.

### Releasing Resources
1. Check if `this.material?.mainTex` exists.
2. If it exists, call `this.material.mainTex.unBind()`.

## Changing it
### Modifying Texture Loading Behavior
1. Adjust the logic within `loadDataIntoShader` to change when `this.loading` is set or how `tex.load()` is called.
2. Ensure any dependent code respects the `this.loading` flag if asynchronous texture loading is critical.

### Changing Default Shader Sources
1. Modify the `super()` call in the constructor to point to different fragment or vertex shader source definitions (e.g., changing `ShaderSources.frag.default_unlit`).
2. This requires ensuring the new sources are available in `ShaderSources`.

## Contracts & pitfalls
- The `loadDataIntoShader` method assumes that if `tex` is present but not loaded, the system can handle the asynchronous loading via `tex.load()`.
- If `this.material` is null, `loadDataIntoShader` exits immediately without setting uniforms.
- The fallback for `U_MAIN_TEX` when the texture is not loaded binds a specific white texture (`whiteTexture(this.gl)`) to texture unit 0.
- The `whiteTexture` function uses a `WeakMap` keyed by `WebGL2RenderingContext` to ensure a single shared white texture per context.

## Configuration
No configuration.
