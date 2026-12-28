# ParticleShader (`src/particles/particle-shader.ts`)

This file defines the `ParticleShader` class, which extends `UnlitShader` to handle the rendering specifics and data injection for particle systems that do not use a traditional model.

## Look here to
- How to configure the particle system rendering parameters (facing, stretch, frames, fadeDistance) for the shader.
- Where to set the particle system's look data (`ParticleImageLook`) for a specific system.
- How the shader sets its uniforms like `u_dot` or `u_brightness` based on the system's configuration.
- What the default values are for particle rendering properties if `look` is null.

## Not here
- The definition of the particle system itself; this only handles the rendering logic.
- The definition of `ParticleFrames`; this is imported from `./particle-settings`.
- The implementation of the base `UnlitShader` class.
- The logic for setting up the shadow atlas or scene copy passes, which are referenced by constants.

## How it works
### Instantiating ParticleShader
1. `ParticleShader.instanciate` is called, which creates a new `ParticleShader` instance using the provided `WebGL2RenderingContext` and `UnlitMaterial`.
2. The constructor sets `this.fragUri` to `ShaderSources.frag.particle` and `this.vertexUri` to `ShaderSources.vertex.particle`.
3. The `loadDataIntoShader` method is called, which first calls `super.loadDataIntoShader()`.
4. It then reads `look` from `this`, defaulting `frames` if `look` is null.
5. It sets uniforms: `u_dot` (0 if material has `mainTex`, 1 otherwise), `u_brightness` (defaults to 1), `u_facing` (defaults to 0), `u_stretch` (defaults to 0), `u_sheet` (based on `frames` columns/rows/blend), `u_softness` (defaults to 0), `u_adds` (defaults to 0).
6. It sets `u_eye` using `Camera.mainCamera.transform.worldPosition`.
7. It sets fixed uniforms: `u_sceneDepth` to `SCENE_COPY_UNITS.depth` and `u_shadowAtlasMap` to `SHADOW_ATLAS_UNIT`.

## Changing it
### Modifying Particle Uniform Defaults
1. Modify the default values used in `loadDataIntoShader` for uniforms like `u_brightness` or `u_stretch`.
2. Ensure the corresponding `ParticleImageLook` structure in `src/particles/particle-settings.ts` supports the new parameter if it is meant to be configurable externally.
3. Verify that the `UnlitMaterial` structure can handle the new data if it affects texture sampling logic.

## Contracts & pitfalls
- The `look` property must be set by the system drawing for this shader to function correctly; if null, default values are used.
- The shader relies on `Camera.mainCamera` being available and having a valid `transform.worldPosition` when `loadDataIntoShader` runs.
- `u_sceneDepth` and `u_shadowAtlasMap` are hardcoded to specific units (`SCENE_COPY_UNITS.depth` and `SHADOW_ATLAS_UNIT`) and must not be changed without updating the rendering pipeline logic.
- `_serializationIgnoreKeys` includes 'look', meaning this property will not be serialized by the base class.

## Configuration
No configuration.
