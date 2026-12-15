# PostEffect (`src/core/render/post-effect.ts`)

This file defines the abstract base class `PostEffect` for implementing full-screen rendering effects in the post-processing stack, and provides a concrete implementation, `RetroEffect`.

## Look here to
- how to implement a new post-processing effect in the pipeline
- where to set shader uniforms specific to a custom effect
- how to ensure GPU resources are cleaned up for a post-effect
- what parameters control the CRT look in `RetroEffect`
- how to trigger the rendering of a post-effect using `render(ctx)`

## Not here
- the actual shader source definitions: found in [shaders/shader-sources.md](/shaders/shader-sources.md)
- the definition of the rendering context or fullscreen program: found in [core/render/render-pass.interface.md](/core/render/render-pass.interface.md)

## How it works
### Rendering a PostEffect
1. The `render(ctx)` method is called.
2. It checks if `ctx.source` exists; if not, it returns early.
3. It initializes the `FullscreenProgram` if it is null, using `ctx.gl` and the effect's `fragUri`.
4. It binds `ctx.target` for writing.
5. It uses the program, binds `ctx.source.colorTexture` to `u_screenTexture`.
6. It calls `setUniforms` to apply effect-specific parameters.
7. It executes `this.program.draw()`.

### RetroEffect Initialization
1. `RetroEffect` sets its `name` to "Retro" and its `fragUri` to `ShaderSources.frag.retro`.
2. When `render` is called, `RetroEffect.setUniforms` is executed, which uses `ctx.gl.uniform1f` to set `u_time`, `u_distortionStrength` (from `this.distortion`), and `u_aberrationSpread` (from `this.aberration`).

## Changing it
### Adding a new PostEffect
1. Create a new class inheriting from `PostEffect`.
2. Define the concrete `name` and `fragUri` for the new effect.
3. Override `setUniforms` to implement the necessary uniform setting logic using `ctx.gl.uniform1f` or other GL calls.
4. Ensure the new effect is registered in the pipeline configuration (external to this file).

### Modifying RetroEffect parameters
1. Change the values of `this.distortion` or `this.aberration` within `RetroEffect`.
2. No other files need modification unless the shader expects different uniform names.

## Contracts & pitfalls
- The `render` method assumes `ctx.source` is available; calling it without a source will result in an early exit.
- The `FullscreenProgram` must be initialized before `render` is called if the effect is to render, or it will be initialized lazily upon the first call.
- The `dispose()` method must be called when the effect is no longer needed to release GPU resources held by the `FullscreenProgram`.
- The `setUniforms` implementation must correctly map effect parameters to the uniforms expected by the shader referenced in `fragUri`.

## Configuration
No configuration.
