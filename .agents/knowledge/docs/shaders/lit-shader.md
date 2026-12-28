# LitShader (`src/shaders/lit-shader.ts`)

This file implements the `LitShader` class, which manages the rendering logic for materials using a standard physically-based rendering (PBR) lighting model, handling various texture maps like color, normal, and roughness.

## Look here to
- How to change the default texture units assigned to PBR maps (e.g., `mainTex`, `normalTex`).
- Where to modify the default fallback textures used when a material map is missing.
- How to ensure material properties like `roughness` are clamped correctly during shader data loading.
- How to implement custom logic for loading or handling `metallicRoughnessTex`.
- Where to find the static definition of extra map defaults used by `LitMaterial`.

## Not here
- The definition of the PBR lighting model itself (handled by the shader sources).
- The specific implementation of texture loading or binding (handled by `textures/texture.ts` and `core/render/fallback-textures.ts`).
- The structure of the `LitMaterial` properties (defined in `materials/lit-material.ts`).
- The rendering context setup or shader program compilation (handled by the base `Shader` class).

## How it works
### Instantiating LitShader
1. Call `LitShader.instanciate(gl, material)` to create an instance, which calls the constructor.
2. The constructor initializes the base `Shader` using default vertex and fragment sources (`ShaderSources.frag.default_lit`, `ShaderSources.vertex.default`).

### Loading Shader Data
1. Call `loadDataIntoShader()` to push material properties to uniforms.
2. `bindMaps()` is called first to set up texture units based on `LIT_MAPS`.
3. Material properties (`color`, `uvScale`, `uvOffset`, `specularStrength`, `roughness`, `normalMapStrength`, `reflection`, `metallic`) are set using `setVec4`, `setVec2`, and `setFloat`.
4. Special uniforms like `u_metallicRoughnessPacked` are determined by checking `hasPackedMetallicRoughness()`.
5. Camera position is set using `Camera.mainCamera.transform.worldPosition`.

### Binding Material Textures
1. `bindMaps()` iterates over `LIT_MAPS`.
2. For each map, `mapTexture(map)` is called to retrieve the texture, potentially triggering asynchronous loading via `askDefault(map)` if the texture is not ready.
3. If a texture is available, it is bound to the correct texture unit (`gl.TEXTURE0 + map.unit`).
4. If no texture is available, `FallbackTextures.get(gl, map.fallback)` is used to bind a fallback texture.

### Deserializing Shader State
1. Call `fromJson(jsonObject)` to load state from a serialized object.
2. The base class handles general deserialization, followed by calling `this.material.fromJson(jsonObject['material'])`.
3. `this.material.extraMapsFromJson(jsonObject)` is called to handle older serialization formats.

## Changing it
### Adjusting PBR Map Texture Units
1. Modify the `LIT_MAPS` constant array in `src/shaders/lit-shader.ts`.
2. Change the `unit` value for the desired `LitMapKey` (e.g., changing `unit: 3` for `specularTex`).
3. Ensure any dependent rendering code that relies on these specific units is updated.

### Changing Default Fallback Textures
1. Modify the `fallback` string within the `LIT_MAPS` constant array.
2. Ensure the corresponding fallback texture exists and is accessible via `core/render/fallback-textures.ts`.

### Implementing Custom Texture Loading Logic
1. Modify the `mapTexture(map: LitMap)` method in `src/shaders/lit-shader.ts`.
2. Adjust the condition checking `this.material.metallicRoughnessTex` to incorporate new texture types or logic.
3. If a new texture type is introduced, ensure `LitMap` and `LIT_MAPS` are updated to reflect the new map key and uniform.

## Contracts & pitfalls
- `LIT_MAPS` defines the canonical mapping between texture keys, shader uniforms, and texture units; changing this requires updating all related rendering logic.
- `mapTexture` relies on `this.material[map.key]` existing or `askDefault` being called; if the material property is missing and `askDefault` fails to resolve the resource, the texture will be null, leading to a fallback bind.
- `loadDataIntoShader` assumes `Camera.mainCamera` is available and populated when called.
- `release()` must be called to prevent texture memory leaks; it explicitly unbinds textures associated with the material maps.

## Configuration
No configuration.
