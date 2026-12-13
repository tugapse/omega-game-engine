# PostEffect (`core/render/post-effect.ts`)

This file defines the abstract base class `PostEffect` for full-screen rendering effects in the post-processing stack, and provides a concrete implementation, `RetroEffect`, for a CRT visual look.

## Look here to
- Implement a new post-processing visual effect by extending `PostEffect`.
- Configure the parameters for the "Retro" CRT effect (e.g., distortion or aberration).
- Understand the rendering pipeline flow for any effect applied in the post-processing stack.
- Find where the fragment shader URI is defined for a specific effect.

## Not here
- The actual shader source code used by effects: defined in [shaders/shader-sources.md](/shaders/shader-sources.md).
- The implementation details of the `FullscreenProgram` class: defined in [core/render/fullscreen-program.md](/core/render/fullscreen-program.md).
- The interface definition for the rendering context: defined in [core/render/render-pass.interface.md](/core/render/render-pass.interface.md).

## How it works
### Rendering a PostEffect
1. Check if `ctx.source` exists; if not, exit early.
2. Obtain the GL context (`ctx.gl`).
3. Initialize `this.program` if it is null, creating a `FullscreenProgram` using the effect's `fragUri`.
4. Bind the `ctx.target` for writing.
5. Use the initialized `this.program`.
6. Bind the source color texture (`ctx.source.colorTexture`) to the shader uniform `u_screenTexture` at texture unit 0.
7. Call `this.setUniforms` to apply effect-specific parameters.
8. Execute `this.program.draw()`.

### Rendering RetroEffect
1. Follow the general `PostEffect.render` flow.
2. `RetroEffect` overrides `setUniforms` to pass `ctx.frame.time` to `u_time`, and its instance properties (`this.distortion`, `this.aberration`) to `u_distortionStrength` and `u_aberrationSpread` respectively.

## Changing it
### Adding a new PostEffect
1. Create a new class extending `PostEffect`.
2. Define the concrete `name` and `fragUri` (referencing a shader in [shaders/shader-sources.md](/shaders/shader-sources.md)).
3. Implement `setUniforms` to pass necessary parameters from the effect instance to the `FullscreenProgram` using `ctx.gl.uniform1f` or similar calls.
4. Ensure the new effect is registered in the system that consumes `PostEffect` instances.

### Modifying RetroEffect parameters
1. Change the public properties `distortion` or `aberration` on `RetroEffect`.
2. If the shader uniform name changes, update the corresponding call within `RetroEffect.setUniforms`.

## Contracts & pitfalls
- The `PostEffect.render` method requires `ctx.source` to be non-null to proceed.
- The `FullscreenProgram` must be initialized correctly upon first use within `render` to ensure `this.program` is not null.
- The `RetroEffect` relies on the existence of `u_time`, `u_distortionStrength`, and `u_aberrationSpread` uniforms in its associated fragment shader.
- The `dispose` method must be called to release GPU resources held by `this.program`.

## Configuration
No configuration.
