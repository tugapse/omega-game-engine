# FullscreenProgram (`src/core/render/fullscreen-program.ts`)

This class manages the lifecycle and execution of a full-screen rendering program, which is used for pixel-by-pixel operations like copies or post-processing effects.

## Look here to
- How do I create a new `FullscreenProgram` instance for a specific fragment shader?
- Where is the logic for compiling and linking the WebGL shaders located?
- How do I bind a texture to a specific unit and ensure the sampler uniform is set correctly?
- What steps are required to release the WebGL resources associated with this program?
- How do I execute the draw call for a full-screen effect?

## Not here
- The definition of the vertex shader source used: found in [shaders/shader-sources.ts](/shaders/shader-sources.md).
- The definition of the embedded shader sources map: found in [shaders/embedded-shaders.ts](/shaders/embedded-shaders.md).
- The overall application entry point or rendering loop: found in [index.ts](/index.md).

## How it works
### Instantiating the Program
1. The `constructor` takes a `WebGL2RenderingContext` (`gl`) and a fragment shader URI (`fragUri`).
2. It retrieves the required vertex source from `EMBEDDED_SHADERS` using `ShaderSources.vertex.fullscreen`.
3. It retrieves the fragment source from `EMBEDDED_SHADERS` using `fragUri`.
4. If either source is missing, an error is thrown.
5. `FullscreenProgram.link` is called to create the `WebGLProgram`.
6. A `WebGLVertexArrayObject` (`vao`) is created using `gl.createVertexArray()`.

### Using the Program
1. Call `use()` to set the program as active on the context.
2. Call `uniform(name)` to retrieve a cached `WebGLUniformLocation` for a named uniform.
3. Call `bindTexture(name, texture, unit)` to activate a texture unit, bind the texture, and set the corresponding sampler uniform.
4. Call `draw()` to bind the `vao`, execute `gl.drawArrays(gl.TRIANGLES, 0, 3)`, and unbind the `vao`.

### Cleanup
1. Call `dispose()` to delete the `program` and `vao` from the context.

## Changing it
### Modifying the Vertex Shader Source
1. Update the source string referenced by `ShaderSources.vertex.fullscreen` in [shaders/shader-sources.ts](/shaders/shader-sources.md).
2. Ensure the new source is correctly mapped in `EMBEDDED_SHADERS` in [shaders/embedded-shaders.ts](/shaders/embedded-shaders.md).
3. Verify that the new shader logic is compatible with the `draw()` call structure.

### Changing the Fragment Shader Logic
1. Update the fragment shader source string provided via the `fragUri` parameter during construction.
2. Ensure the new shader logic correctly interacts with uniforms set via `bindTexture` (e.g., texture sampler names).
3. If the shader requires new uniforms, update the calling code to use `uniform(name)` before calling `bindTexture`.

## Contracts & pitfalls
- The program relies on the vertex shader being exactly `ShaderSources.vertex.fullscreen` for all instances.
- The `draw()` method assumes the necessary textures and uniforms have been set up prior to calling it.
- The `uniform()` method caches results; if the underlying program is re-linked without disposing, stale uniform locations might be returned if the program object itself changes.
- The `link` static method throws if compilation or linking fails, requiring robust error handling in the constructor.

## Configuration
No configuration.
