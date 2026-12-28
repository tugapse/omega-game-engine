# ParticleTrailLook (`src/particles/particle-trail-look.ts`)

This file manages the rendering pipeline for particle trails, handling shader initialization, texture loading, and GPU buffer uploads for drawing ribbon-like segments.

## Look here to
- How do I initialize or re-initialize the `ParticleTrailShader` when creating a `ParticleTrailLook` instance?
- Where is the texture loading logic for the trail material handled?
- How can I update the GPU data for the trails based on new `ParticleTrails` data?
- What are the necessary parameters (`settings`, `look`) required to generate the rendering components?
- How should I clean up resources when the trail look is no longer needed?

## Not here
- The definition of the particle trail geometry structure: defined in `./particle-trails.ts` (`ParticleTrails`, `TRAIL_PIECES`).
- The specific shader source code: defined in `./particle-shader.ts` (`ParticleShader`, `ParticleTrailShader`).
- The implementation details of the GPU buffer management: handled by `InstanceSource` in [core/render/instancing.md](/core/render/instancing.md).

## How it works
### Initializing the Trail Look
1. A `ParticleTrailLook` is instantiated with a `WebGL2RenderingContext`.
2. Calling `shader(settings, look)` checks if `this._shader` exists. If not, it creates a `ParticleTrailShader` using the provided `_gl` context and an `UnlitMaterial`.
3. The shader is initialized, and necessary buffers (`position`, `uv`, `normal`, `tangent`, `bitangent`, `indices`) are created on the GPU.
4. `shader.initBuffers(gl, new SpriteMesh())` sets up the initial buffer structure.
5. The `look` object on the shader is configured using `settings.brightness`, `look.fadeDistance`, etc.
6. `load(settings.textureUri, this._shader.material)` asynchronously loads the texture specified by `settings.textureUri` into the material.

### Uploading Trail Data
1. Calling `upload(trails)` takes `ParticleTrails` data.
2. It calculates `this._count` based on `trails.points`.
3. If `this._count` is positive, it ensures `this._buffer` exists, binds it, and uploads the relevant subarray of `trails.data` to the GPU using `gl.DYNAMIC_DRAW`.

## Changing it
### Modifying Shader Parameters
1. Update the logic within `ParticleTrailShader.loadDataIntoShader()` if the default `u_dot` value needs to change based on material presence.
2. Ensure the `ParticleTrailLook.shader()` method correctly passes the new `settings.brightness` or `look.fadeDistance` to the shader's `look` object.

### Changing GPU Data Upload Strategy
1. Modify the calculation of `this._count` in `upload(trails)` if the definition of a "point" or the required data size changes.
2. Adjust the slicing logic in `gl.bufferData` within `upload(trails)` if the structure of `trails.data` changes relative to `TRAIL_PIECES.floats`.

## Contracts & pitfalls
- The `ParticleTrailLook` relies on `Resources.for(this._gl).getTexture(uri)` completing successfully for the texture to be correctly assigned to the material.
- The `upload` method assumes `trails.data` contains data structured according to `TRAIL_PIECES.floats`.
- The `shader` method assumes that if `this._shader` is null, the necessary `UnlitMaterial` and `SpriteMesh` can be instantiated successfully.
- The `destroy()` method must be called to prevent GPU memory leaks for `this._buffer` and the shader resources.

## Configuration
No configuration.
