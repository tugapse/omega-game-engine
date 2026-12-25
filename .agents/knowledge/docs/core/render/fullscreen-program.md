# FullscreenProgram (`core/render/fullscreen-program.ts`)

This class manages the creation, usage, and rendering of a full-screen triangle program, which is used for pixel-by-pixel operations like copies or tone mapping.

## Look here to
- How do I create a new `FullscreenProgram` instance for a specific fragment shader?
- Where is the logic to link vertex and fragment shaders into a `WebGLProgram`?
- How do I bind a texture to a specific unit and set its sampler uniform?
- What is the correct sequence to use, draw, and dispose of a `FullscreenProgram`?
- How can I retrieve a cached uniform location by name?

## Not here
- The specific source code for embedded shaders: found in [shaders/embedded-shaders.md](/shaders/embedded-shaders.md).
- The logic for including shader snippets: found in [shaders/shader-includes.md](/shaders/shader-includes.md).
- The definition of the default vertex shader source: found in [shaders/shader-sources.md](/shaders/shader-sources.md).

## How it works
### Program Initialization Flow
1. Instantiate `FullscreenProgram` by providing `gl`, `fragUri`, and optionally `vertUri`.
2. Check `EMBEDDED_SHADERS` for both vertex and fragment sources; throw if missing.
3. Call `FullscreenProgram.link` to compile and link the shaders into `this.program`.
4. Create a `WebGLVertexArrayObject` (`this.vao`) using `gl.createVertexArray()`.

### Rendering Flow
1. Call `use()` to set `this.program` as the active program on `gl`.
2. Call `bindTexture(name, texture, unit)` to activate the correct texture unit and set the sampler uniform.
3. Call `draw()`:
    a. Bind `this.vao` using `gl.bindVertexArray(this.vao)`.
    b. Draw 3 triangles using `gl.drawArrays(gl.TRIANGLES, 0, 3)`.
    c. Unbind the VAO using `gl.bindVertexArray(null)`.

### Cleanup Flow
1. Call `dispose()`:
    a. Delete the program using `gl.deleteProgram(this.program)`.
    b. Delete the VAO using `gl.deleteVertexArray(this.vao)`.

## Changing it
### Changing the default vertex shader
1. Modify the default vertex shader URI used in the constructor signature (`vertUri: string = ShaderSources.vertex.fullscreen`).
2. Update the corresponding default value in [shaders/shader-sources.md](/shaders/shader-sources.md).

### Modifying shader linking behavior
1. Modify the `FullscreenProgram.link` static method.
2. Adjust the error handling or compilation/linking logic within the `compile` helper function.

## Contracts & pitfalls
- The constructor requires that both the fragment and vertex shader sources exist in `EMBEDDED_SHADERS`.
- The `draw()` method assumes the VAO is correctly set up for a full-screen triangle (3 vertices).
- The `uniform()` method relies on the internal `locations` Map to cache results; repeated calls for the same name will use the cached value.
- The `bindTexture` method assumes the texture unit index (`unit`) corresponds correctly to the sampler uniform name provided.

## Configuration
No configuration.
