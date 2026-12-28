# LitShader (`src/shaders/lit-shader.ts`)

This file implements the shader logic for materials using standard physically-based rendering (PBR) lighting, managing the binding and loading of multiple texture maps like color, normal, and roughness.

## Look here to
- How to modify the default texture units assigned to PBR maps (mainTex, normalTex, etc.)
- Where to change the default built-in textures used when a material map is missing
- How to ensure the shader correctly loads material properties like `roughness` or `metallic`
- How to handle the asynchronous loading of textures when `loadDataIntoShader` is called
- How to serialize or deserialize the shader state, including texture references

## Not here
- The definition of the PBR lighting model itself (handled by the shader sources).
- The specific implementation of texture loading/unloading (handled by `textures/texture.ts`).
- The definition of the `LitMaterial` properties (handled by [materials/lit-material.ts](/materials/lit-material.md)).
- The definition of the texture units used for sky/probe maps ([reflections/reflection-units.ts](/reflections/reflection-units.ts)).

## How it works
### Initialization and Setup
1. `LitShader.instanciate` is called to create a new instance, passing the `WebGL2RenderingContext` and `LitMaterial`.
2. The constructor calls `super()` using default vertex and fragment sources (`ShaderSources.frag.default_lit`, `ShaderSources.vertex.default`).
3. The `isBuiltIn` getter checks if the shader is the default lit shader configuration.

### Loading Material Data
1. `loadDataIntoShader` is called to populate uniforms.
2. `bindMaps` is called first to ensure all required textures are bound to their correct units.
3. Material properties (`color`, `uvScale`, `uvOffset`, `specularStrength`, `roughness`, `normalMapStrength`, `reflection`, `metallic`) are set as uniforms using `setVec4`, `setVec2`, and `setFloat`.
4. Camera position is set using `Camera.mainCamera.transform.worldPosition`.

### Binding Textures
1. `bindMaps` iterates over the static `LIT_MAPS` array.
2. For each map, `mapTexture` is called to retrieve the texture from the material.
3. If the texture is not loaded (`texture` is null), `askDefault` is called to asynchronously request the built-in fallback texture from [core/resources/resources.ts](/core/resources/resources.md).
4. If a texture exists, it is bound to the correct texture unit (`gl.TEXTURE0 + map.unit`); otherwise, the fallback texture from [core/render/fallback-textures.ts](/core/render/fallback-textures.md) is bound.

### Serialization
1. `toJsonObject` serializes the shader state, including references to `mainTex` and `normalTex` from the material.
2. `fromJson` first calls `super.fromJson` and then delegates material deserialization to `this.material.fromJson`, followed by `this.material.extraMapsFromJson`.

## Changing it
### Modifying PBR Map Assignments
1. Modify the `LIT_MAPS` constant array in `src/shaders/lit-shader.ts` to change which `LitMapKey` maps to which `uniform` and `unit`.
2. If changing the `uniform`, ensure the corresponding uniform name is valid in the shader source (which is external to this file).
3. If changing the `unit`, ensure this unit does not conflict with other fixed units like the shadow atlas (Unit 2).

### Changing Default Fallback Textures
1. Modify the `builtin` string within the `LIT_MAPS` array to point to a different built-in texture.
2. If changing the fallback, ensure the string matches a key available in [core/resources/builtin-textures.ts](/core/resources/builtin-textures.ts).

## Contracts & pitfalls
- The `LIT_MAPS` array defines the fixed texture units (0, 1, 3, 4, 5, 6) used for PBR maps; changing these requires coordination with rendering pipeline logic.
- When `mapTexture` returns `null`, the shader draws with a one-texel stand-in until `askDefault` resolves the texture asynchronously.
- `loadDataIntoShader` relies on `Camera.mainCamera` being initialized and accessible when it runs.
- `release` must be called to unbind all associated textures (`mainTex`, `normalTex`, etc.) if they exist on the material.

## Configuration
No configuration.
