# ParticleShader (`src/particles/particle-shader.ts`)

This file defines `ParticleShader`, a specialized `UnlitShader` responsible for rendering particle systems that do not use a traditional model.

## Look here to
- How do I configure the visual properties (facing, stretch, frames, brightness, fadeDistance, adds) for a particle system shader?
- Where is the logic to set up the shader uniforms for a particle system?
- How is the `ParticleShader` instantiated when rendering?
- What are the required inputs for the `ParticleImageLook` interface?

## Not here
- The definition of the particle system's visual properties: `ParticleImageLook` is defined here, but its usage context is external.
- The specific shader source code: The URIs point to `ShaderSources.frag.particle` and `ShaderSources.vertex.particle` ([shaders/shader-sources.md]).
- The camera's world position: This is retrieved from `Camera.mainCamera.transform.worldPosition` ([entities/camera.md]).
- The base rendering material: It inherits from `UnlitShader` ([shaders/unlit-shader.md]).

## How it works
### Instantiating ParticleShader
1. `ParticleShader.instanciate` is called with a `WebGL2RenderingContext` and an `UnlitMaterial` to create a new instance.
2. The constructor sets `this.fragUri` to `ShaderSources.frag.particle` and `this.vertexUri` to `ShaderSources.vertex.particle`.
3. The `loadDataIntoShader` method is called to populate uniforms based on the instance's `look` property.

### Loading Particle Shader Data
1. `loadDataIntoShader` first calls `super.loadDataIntoShader()`.
2. It reads the `look` property, defaulting `frames` to `undefined` if `look` is null.
3. It sets uniforms: `u_dot` (0 if `material?.mainTex` exists, 1 otherwise), `u_brightness` (defaults to 1), `u_facing` (defaults to 0), `u_stretch` (defaults to 0), `u_sheet` (a Vec3 derived from `frames` columns/rows/blend), `u_softness` (defaults to 0), and `u_adds` (1 or 0).
4. It sets `u_eye` using `Camera.mainCamera.transform.worldPosition`.
5. It sets rendering context uniforms: `u_sceneDepth` using `SCENE_COPY_UNITS.depth` ([core/render/scene-copy.md]) and `u_shadowAtlasMap` using `SHADOW_ATLAS_UNIT` ([core/render/pass/shadow-atlas-pass.md]).

## Changing it
### Modifying default particle dot rendering
1. Change the logic within `loadDataIntoShader` where `this.setInt('u_dot', this.material?.mainTex ? 0 : 1);` is executed.
2. If the default behavior needs to change, ensure the `UnlitMaterial` ([materials/unlit-material.md]) can support the new texture check.

### Changing default uniform values
1. Modify the default values used in `loadDataIntoShader` for uniforms like `u_brightness` or `u_stretch` (e.g., changing `look?.brightness ?? 1` to a different default).
2. Ensure the `ParticleImageLook` interface is updated if the new default requires a new field.

## Contracts & pitfalls
- The `look` property must be set by the system drawing for this shader to function correctly; if null, default values are used.
- The shader relies on `Camera.mainCamera` existing and having a valid `transform.worldPosition` when `loadDataIntoShader` is called.
- `u_sceneDepth` and `u_shadowAtlasMap` are hardcoded to specific units (`SCENE_COPY_UNITS.depth` and `SHADOW_ATLAS_UNIT`) and must not be changed without updating the corresponding rendering passes.
- The `_serializationIgnoreKeys` list must be maintained if new properties are added to `ParticleShader` that should not be serialized.

## Configuration
No configuration.
