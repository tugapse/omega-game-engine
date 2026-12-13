# UnlitShader (`src/shaders/unlit-shader.ts`)

This file defines the `UnlitShader` class, which extends `Shader` to handle rendering objects using an unlit material by managing specific uniforms like color, UV scaling, and the main texture.

## Look here to
- How to instantiate `UnlitShader` given a `WebGL2RenderingContext` and `UnlitMaterial`.
- Where to modify the texture loading behavior for `UnlitMaterial.mainTex` within the shader.
- How to ensure the shader cleans up its resources when released.
- What uniforms are set when rendering with an unlit material.

## Not here
- The definition or structure of `UnlitMaterial` itself ([materials/unlit-material.md]).
- The specific uniform constants used, such as `ShaderUniformsEnum.U_MAT_COLOR` ([enums/shader-uniforms.enum.md]).
- The core logic for the base `Shader` class, which this class extends.

## How it works
### Instantiating UnlitShader
1. Call `UnlitShader.instanciate(gl, material)` to create a new instance.
2. The constructor calls `super(gl, material, ShaderSources.frag.default_unlit, ShaderSources.vertex.default)` to initialize the base shader with specific vertex and fragment sources.

### Loading Data into Shader
1. `loadDataIntoShader()` is called during rendering.
2. Checks if `this.material` exists; if not, it returns early.
3. Calls `super.loadDataIntoShader()` to handle base uniform loading.
4. Sets `U_MAT_COLOR`, `U_UV_SCALE`, and `U_UV_OFFSET` using properties from `this.material`.
5. Checks `this.material.mainTex`:
    a. If the texture exists, is not loaded, and `this.loading` is false: sets `this.loading = true`, calls `tex.setGL(this.gl)`, and initiates `tex.load()`, setting `this.loading = false` upon completion.
    b. If the texture is loaded (`tex?.isImageLoaded`): calls `this.setTexture(ShaderUniformsEnum.U_MAIN_TEX, tex, 0)`.
    c. If the texture is not loaded: it retrieves the uniform location for `U_MAIN_TEX` and binds a shared white texture (`whiteTexture(this.gl)`) to texture unit 0, setting the uniform to 0.

## Changing it
### Modifying Texture Loading Behavior
1. Locate `loadDataIntoShader()` in `src/shaders/unlit-shader.ts`.
2. Adjust the condition `if (tex && !tex.isImageLoaded && !this.loading)` to change when texture loading is initiated.
3. If changing loading logic, ensure the state management (`this.loading = true/false`) is correctly synchronized with the texture's asynchronous load completion.

### Changing Default Shader Sources
1. Modify the `super()` call within the constructor in `src/shaders/unlit-shader.ts`.
2. Update `ShaderSources.frag.default_unlit` or `ShaderSources.vertex.default` to point to new shader source definitions.

## Contracts & pitfalls
- The `loadDataIntoShader` method assumes that if `tex.isImageLoaded` is false, the fallback mechanism (binding the white texture) is acceptable for rendering until the texture is ready.
- The `loading` flag must be correctly managed (set to true before `tex.load()` and false in the `.finally()` callback) to prevent multiple concurrent texture loading attempts.
- The `whiteTexture` function relies on a `WeakMap` keyed by `WebGL2RenderingContext` to ensure a single white texture is created per context.
- The `release()` method must be called to ensure `this.material.mainTex.unBind()` is executed if the material has a main texture.

## Configuration
No configuration.
