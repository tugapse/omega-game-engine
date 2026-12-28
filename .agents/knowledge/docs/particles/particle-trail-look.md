# ParticleTrailLook (`src/particles/particle-trail-look.ts`)

This file manages the rendering pipeline for particle trails, handling shader initialization, texture loading, and GPU buffer uploads for drawing ribbon-like structures.

## Look here to
- How do I initialize or reuse the `ParticleTrailShader` when rendering particle trails?
- Where is the logic to upload particle point data to the GPU buffer for rendering?
- How can I change the shader's dot value (`u_dot`) based on material presence?
- What is the correct procedure for cleaning up resources associated with `ParticleTrailLook`?
- How is the texture URI managed and loaded asynchronously for the trail look?

## Not here
- The definition of the particle trail geometry structure: defined in `particles/particle-trails.ts` (`TRAIL_PIECES`).
- The specific implementation of the shader logic: defined in `particles/particle-shader.ts` (`ParticleShader`).
- The core instancing interface: defined in `core/render/instancing.ts` (`InstanceSource`).

## How it works
### Initializing the Trail Look
1. An instance of `ParticleTrailLook` is created with a `WebGL2RenderingContext`.
2. When `shader` is called, if `_shader` is null, a new `ParticleTrailShader` is instantiated, initialized, and its necessary buffers (`position`, `uv`, `normal`, `tangent`, `bitangent`, `indices`) are created.
3. The shader's buffers are initialized using `SpriteMesh`.
4. The `look` object on the shader is configured using `settings.brightness`, `look.fadeDistance`, etc.
5. `load` is called to asynchronously fetch the texture specified by `settings.textureUri` and assign it to the material.

### Uploading Particle Data
1. The `upload` method takes `ParticleTrails` data.
2. The count `_count` is set to `max(trails.points - 1, 0)`. If zero, the method returns early.
3. A buffer (`_buffer`) is ensured to exist, and its data is set using `gl.bufferData` with `gl.DYNAMIC_DRAW` using the subarray of `trails.data`.

### Retrieving Render Data
1. The `pieces` getter returns an `InstanceSource` object containing the GPU buffer (`_buffer`) and the calculated count (`_count`) if data exists.
2. The `triangles` getter returns the total number of triangles based on `_count`.

## Changing it
### Modifying Shader Behavior on Initialization
1. Modify the `ParticleTrailShader` constructor or `loadDataIntoShader` method in `src/particles/particle-trail-look.ts` to change the default value of `u_dot` (currently 2, or 0 if `material?.mainTex` exists).

### Changing how particle data is uploaded
1. Modify the `upload` method in `src/particles/particle-trail-look.ts` to alter how `trails.data` is sliced or how `gl.bufferData` is called, ensuring the new data type matches `TRAIL_PIECES`.

## Contracts & pitfalls
- The `shader` method relies on `UnlitMaterial` being correctly initialized to handle texture assignment.
- The `load` method uses a check (`if (this._loadedUri === uri) return;`) to prevent redundant texture loading, but the texture assignment relies on the asynchronous completion of the promise.
- The `upload` method assumes `trails.data` contains data structured according to `TRAIL_PIECES.floats`.
- The `destroy` method must be called to prevent WebGL buffer and shader leaks.

## Configuration
No configuration.
