# FullscreenProgram (`src/core/render/fullscreen-program.ts`)

This class manages the creation, usage, and rendering of a full-screen triangle program, which is used for post-processing effects like copies or tone mapping.

## Look here to
- How to create a new `FullscreenProgram` instance for a specific fragment shader.
- Where to find the static `link` method for compiling vertex and fragment shaders.
- How to bind a texture to a specific unit and set its corresponding sampler uniform.
- How to execute the draw call for the full-screen triangle.
- How to clean up the WebGL resources associated with the program.

## Not here
- The definitions of the embedded shaders themselves ([shaders/embedded-shaders.md](/shaders/embedded-shaders.md)).
- The logic for including shader snippets ([shaders/shader-includes.ts](/shaders/shader-includes.ts)).
- The specific URI keys for vertex/fragment shaders ([shaders/shader-sources.ts](/shaders/shader-sources.ts)).

## How it works
### Program Instantiation
1. The `constructor` is called with a `WebGL2RenderingContext` (`gl`), a fragment shader URI (`fragUri`), and an optional vertex shader URI (`vertUri`).
2. It retrieves the raw shader sources from `EMBEDDED_SHADERS` using the provided URIs.
3. It validates that both vertex and fragment sources exist; otherwise, it throws an error.
4. It calls `FullscreenProgram.link` to compile and link the shaders into a `WebGLProgram`.
5. It creates and stores a `WebGLVertexArrayObject` (`vao`) required for drawing.

### Rendering a Frame
1. Call `use()` to set the `program` as the active program on the context.
2. Call `bindTexture()` to activate a texture unit, bind a `WebGLTexture`, and set the sampler uniform in the shader.
3. Call `draw()`:
    a. Binds the internal `vao`.
    b. Executes `gl.drawArrays(gl.TRIANGLES, 0, 3)` to render the full-screen triangle.
    c. Unbinds the `vao`.

### Resource Cleanup
1. Call `dispose()` to explicitly call `gl.deleteProgram(this.program)` and `gl.deleteVertexArray(this.vao)` to free GPU resources.

## Changing it
### Changing the default vertex shader
1. Modify the `vertUri` argument passed to the `constructor` to use a different URI key from `ShaderSources.vertex.fullscreen`.
2. Ensure the new URI key exists in `EMBEDDED_SHADERS` ([shaders/embedded-shaders.md](/shaders/embedded-shaders.md)).

### Adding a new uniform parameter
1. Call `uniform(name)` to retrieve the location for the new uniform.
2. Use the returned location in the rendering loop to set the uniform value (e.g., via `gl.uniform1f` or `gl.uniform3fv`).

## Contracts & pitfalls
- The constructor requires valid, embedded shader sources for both the fragment and vertex shaders; failure to provide these throws an error.
- The `vao` must be bound before calling `draw()`, and it must be unbound afterward.
- The `uniform` method caches results; subsequent calls for the same name will return the cached location without re-querying the GL context.
- The `bindTexture` method defaults to `gl.TEXTURE_2D` if no target is specified.

## Configuration
No configuration.
