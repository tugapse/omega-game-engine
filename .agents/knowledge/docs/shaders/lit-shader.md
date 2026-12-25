# LitShader (`src/shaders/lit-shader.ts`)

This file implements the `LitShader` class, which manages the rendering logic for materials using a standard Physically Based Rendering (PBR) lighting model, handling various texture maps and material properties.

## Look here to
- How to modify the default texture units assigned to PBR maps (e.g., changing `unit: 0` for `mainTex`).
- Where to adjust the default built-in textures used when a material map is missing (e.g., `BuiltinTextures.white`).
- How to inject custom material properties (like `u_reflection` or `u_metallic`) into the shader uniforms during rendering.
- How to handle the loading sequence for material textures, specifically when a texture is not yet loaded (`mapTexture` logic).
- Where to override the default vertex or fragment shader sources used by `LitShader`.

## Not here
- The definition of the PBR lighting model itself; this file only binds the necessary inputs.
- The specific implementation of texture loading or resource management; this is delegated to `textures/texture.ts` and `core/resources/resources.ts`.
- The definition of the `LitMaterial` properties; these are accessed via `materials/lit-material.ts`.
- The definition of the WebGL context or camera state; these are provided externally or accessed via `entities/camera.ts`.

## How it works
### Instantiating LitShader
1. `LitShader.instanciate` is called with a `WebGL2RenderingContext` and a `LitMaterial` to create a new instance.
2. The constructor initializes the shader by calling `super` with default fragment (`ShaderSources.frag.default_lit`) and vertex (`ShaderSources.vertex.default`) sources.

### Loading Shader Data
1. `loadDataIntoShader` is called to populate uniforms.
2. `bindMaps` is called first to ensure all texture units are correctly set up based on `LIT_MAPS`.
3. Material properties (`color`, `uvScale`, `uvOffset`, `specularStrength`, `roughness`, `normalMapStrength`, `reflection`, `metallic`) are set as uniforms using `setVec4`, `setVec2`, and `setFloat`.
4. Camera position is set using `setVec3` from `Camera.mainCamera.transform.worldPosition`.

### Binding Material Textures
1. `bindMaps` iterates over `LIT_MAPS`.
2. For each map, `mapTexture` is called to retrieve the texture.
3. If `mapTexture` returns a texture, it is bound to the correct texture unit (`gl.TEXTURE0 + map.unit`).
4. If `mapTexture` returns null (meaning the texture is loading), the fallback texture defined in `LIT_MAPS` is bound using `FallbackTextures.get`.
5. The corresponding uniform integer is set to the map's unit index.

### Deserializing Shader State
1. `fromJson` is called, first calling `super.fromJson`.
2. The material state is deserialized by calling `this.material.fromJson(jsonObject['material'])`.
3. Older file formats are handled by calling `this.material.extraMapsFromJson(jsonObject)`.

## Changing it
### Changing the default texture unit for a PBR map
1. Modify the `unit` property within the `LIT_MAPS` array for the desired `LitMapKey`.
2. Ensure that any code relying on the old unit number is updated, or that the rendering pipeline is aware of the new unit index.

### Changing the default fallback texture for a map
1. Update the `fallback` string in the `LIT_MAPS` array for the target map.
2. Ensure that the string matches a key available in `core/render/fallback-textures.ts`.

### Adding a new PBR map type
1. Define a new `LitMapKey` in the `LitMapKey` type.
2. Add a new entry to the `LIT_MAPS` array, specifying the `uniform`, `unit`, `builtin`, and `fallback`.
3. Update `loadDataIntoShader` to read the new property from `LitMaterial`.
4. Update `release` and `destroy` methods to handle the new texture map.

## Contracts & pitfalls
- The `LIT_MAPS` array defines the fixed texture units (0, 1, 3, 4, 5, 6) used for PBR maps; changing these requires updating all related logic.
- `mapTexture` returns `null` if a texture is not loaded, causing the system to use the fallback texture defined in `LIT_MAPS` until the texture loads asynchronously.
- The `askedDefaults` Set prevents redundant asynchronous requests for built-in textures via `askDefault`.
- The `cutsAlpha` getter relies on `this.fragUri` matching `ShaderSources.frag.default_lit` to determine if the shader is the primary lit shader.

## Configuration
No configuration.
