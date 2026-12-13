# LitShader (`shaders/lit-shader.ts`)

This file implements the `LitShader` class, which extends `Shader` to handle physically based rendering materials by managing various texture uniforms like main, normal, specular, roughness, AO, and emissive maps.

## Look here to
- How to correctly bind textures to specific WebGL texture units (0 through 6) within `checkAndLoadTextures`.
- Where to find the default texture URIs used when a material does not specify a map (e.g., white/black fallbacks).
- How to serialize and deserialize the extra texture maps (`specularTex`, `roughnessTex`, etc.) when saving/loading a material state.
- What uniforms are set during `loadDataIntoShader` for material properties like `U_SPECULAR_STRENGTH` and `U_ROUGHNESS`.

## Not here
- The definition or structure of the `LitMaterial` itself: see [materials/lit-material.md].
- The implementation details of texture loading or binding: see [textures/texture.md].
- The definition of camera properties used in uniforms: see [entities/camera.md].

## How it works
### Initialization and Setup
1. `LitShader.instanciate` is the entry point, creating a new `LitShader` instance using `new LitShader(gl, material)`.
2. The constructor calls `super()` passing specific shader sources (`ShaderSources.frag.default_lit` and `ShaderSources.vertex.default`).

### Loading Material Data
1. `loadDataIntoShader` is called to populate shader uniforms.
2. It first calls `checkAndLoadTextures()` to ensure all required textures are loaded and bound.
3. It then sets standard uniforms: `U_MAT_COLOR`, `U_UV_SCALE`, `U_UV_OFFSET`, `U_SPECULAR_STRENGTH`, `U_ROUGHNESS`, `U_NORMAL_MAP_STRENGTH`, and `U_CAMERA_POSITION` (using `Camera.mainCamera.transform.worldPosition`).

### Texture Binding Flow
1. `checkAndLoadTextures` iterates through required maps (main, normal, specular, etc.).
2. For each map, `bindMap` is called, which checks if the texture (`tex`) is loaded (`isImageLoaded`).
3. If not loaded, it attempts to load the default texture via `defaultGetter` (e.g., `Resources.for(gl).getTexture(BuiltinTextures.white)`).
4. If a texture is active, the code secures the WebGL state by calling `gl.activeTexture(this.gl.TEXTURE0 + unit)` and binding the texture to the correct unit, setting the uniform sampler location (`gl.uniform1i`).

### Serialization/Deserialization
1. `toJsonObject` serializes the shader state, explicitly excluding default texture maps defined in `EXTRA_MAP_DEFAULTS`.
2. `fromJson` deserializes the state, iterating over `EXTRA_MAP_DEFAULTS` keys. If a JSON entry exists and is not a default URI, it fetches the texture via `Resources.for().getTexture(json.url)` and updates `this.material`.

## Changing it
### Modifying Uniform Values
1. Update the values set in `loadDataIntoShader` for the relevant `ShaderUniformsEnum` constants.
2. Ensure the corresponding `LitMaterial` property (e.g., `material.specularStrength`) is correctly updated in the calling code.

### Adding a New Texture Map
1. Define a new entry in `LitShader.EXTRA_MAP_DEFAULTS` mapping a new `ExtraMap` type to a default texture URI from [core/resources/builtin-textures.md].
2. Update `checkAndLoadTextures` to include a new call to `bindMap` for the new map, specifying its uniform name and texture unit.
3. Update `toJsonObject` and `fromJson` to handle the serialization/deserialization of the new map type.

## Contracts & pitfalls
- Texture binding relies on the WebGL state being correctly managed; the code explicitly secures the state using `gl.activeTexture` to prevent unit collisions.
- When deserializing, the code relies on `Resources.for().getTexture(json.url)` succeeding for any non-default URI found in the JSON.
- The `EXTRA_MAP_DEFAULTS` define the fallback behavior; if a map is not present in the JSON, the default texture (white/black) is used implicitly by the binding logic.
- The `loadDataIntoShader` assumes `Camera.mainCamera` exists and has a valid `transform.worldPosition`.

## Configuration
No configuration.
