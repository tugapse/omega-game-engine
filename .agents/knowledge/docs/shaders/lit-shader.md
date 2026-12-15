# LitShader (`src/shaders/lit-shader.ts`)

This file implements the shader logic for physically-based rendering (PBR) materials, managing the loading and binding of various texture maps (color, normal, specular, etc.) to the rendering pipeline.

## Look here to
- How to ensure all PBR texture maps are correctly loaded or fall back to built-in values.
- Where to modify the default PBR texture URIs used when a material omits a specific map.
- How to serialize or deserialize the state of a LitMaterial including its associated texture maps.
- Which uniforms are set on the shader based on the LitMaterial properties (e.g., color, roughness).

## Not here
- The definition of the PBR lighting model itself: this is handled by the shader sources (`ShaderSources.frag.default_lit`).
- The logic for creating the base WebGL context or the `LitMaterial` instance: this is handled by the material class ([materials/lit-material.ts](/materials/lit-material.md)).
- The definition of the specific texture units used for different maps: these are hardcoded within `checkAndLoadTextures`.

## How it works
### Instantiating the Shader
1. The static method `LitShader.instanciate` is called, which creates a new instance using the provided `WebGL2RenderingContext` and `LitMaterial`.
2. The constructor initializes the shader by setting the default vertex and fragment sources (`ShaderSources.frag.default_lit`, `ShaderSources.vertex.default`).

### Loading Material Data
1. `loadDataIntoShader` is called, which first calls `checkAndLoadTextures`.
2. Material properties like `color`, `uvScale`, `uvOffset`, `specularStrength`, `roughness`, and `normalMapStrength` are read from `this.material` and set as uniforms using `setVec4`, `setVec2`, and `setFloat`.
3. The camera's world position is retrieved from `Camera.mainCamera.transform.worldPosition` and set as the `U_CAMERA_POSITION` uniform.

### Loading Textures
1. `checkAndLoadTextures` iterates over required maps (main, normal, specular, roughness, ao, emissive).
2. For each map, `bindMap` checks if the material's texture is loaded (`activeTex.isImageLoaded`).
3. If not loaded, `bindMap` calls the provided `defaultGetter` (which uses `Resources.for(gl).getTexture(BuiltinTextures.*)`) to retrieve a fallback texture.
4. The active texture is bound to a specific texture unit (0 through 6) using `this.gl.activeTexture` and `this.gl.bindTexture`, and the corresponding uniform is set via `this.gl.uniform1i`.

## Changing it
### Changing the default fallback texture for a map
1. Modify the `LitShader.EXTRA_MAP_DEFAULTS` static property in `src/shaders/lit-shader.ts`.
2. Update the corresponding entry in `core/resources/builtin-textures.ts` if the new default texture needs to be defined there.

### Altering the texture unit mapping for a map
1. Modify the call to `bindMap` within `checkAndLoadTextures` in `src/shaders/lit-shader.ts`.
2. Change the third argument (the `unit` number) for the specific map binding.

## Contracts & pitfalls
- The shader relies on `Camera.mainCamera` existing and having a valid `transform.worldPosition` when `loadDataIntoShader` is called.
- Texture loading in `checkAndLoadTextures` is asynchronous; the shader state might be partially updated if textures are loading.
- The `bindMap` function explicitly handles texture unit collisions by securing the WebGL state, but relies on the provided `defaultGetter` to return a valid texture object.
- `toJsonObject` only serializes custom maps if they are not using the predefined default URIs defined in `EXTRA_MAP_DEFAULTS`.

## Configuration
No configuration.
