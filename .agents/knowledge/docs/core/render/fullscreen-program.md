# FullscreenProgram (`core/render/fullscreen-program.ts`)

This class manages a WebGL program specifically designed to render a full-screen triangle, typically used for post-processing effects like copies or tone mapping.

## Look here to
- How do I create a new fullscreen pass using a custom fragment shader?
- Where is the logic for compiling and linking the WebGL program located?
- How should I bind a texture to a specific unit for a fullscreen effect?
- What must I do to clean up the resources when a FullscreenProgram is no longer needed?

## Not here
- The list of available embedded shaders is defined in [shaders/embedded-shaders.md](/shaders/embedded-shaders.md).
- The specific vertex shader source used for fullscreen passes is referenced in [shaders/shader-sources.ts](/shaders/shader-sources.md).
- General shader compilation and linking utilities are not shown here.

## How it works
### Instantiating the Program
1. The `FullscreenProgram` constructor receives a `WebGL2RenderingContext` (`gl`) and a fragment shader URI (`fragUri`).
2. It retrieves the required vertex shader source from `EMBEDDED_SHADERS` using `ShaderSources.vertex.fullscreen`.
3. It retrieves the fragment shader source from `EMBEDDED_SHADERS` using `fragUri`.
4. If either source is missing, an error is thrown.
5. The static method `FullscreenProgram.link` compiles and links the shaders into a `WebGLProgram`.
6. A `WebGLVertexArrayObject` (`vao`) is created, as required by WebGL2 even for simple draws.

### Drawing the Full-Screen Triangle
1. The `draw()` method is called.
2. It binds the stored `vao` using `this.gl.bindVertexArray(this.vao)`.
3. It executes `this.gl.drawArrays(this.gl.TRIANGLES, 0, 3)` to render the triangle.
4. It unbinds the `vao` using `this.gl.bindVertexArray(null)`.

## Changing it
### Changing the Fragment Shader Used
1. Modify the `fragUri` passed to the `FullscreenProgram` constructor.
2. Ensure the corresponding shader source exists within `EMBEDDED_SHADERS` in [shaders/embedded-shaders.md](/shaders/embedded-shaders.md).
3. If the shader requires new uniforms, update the code that calls `uniform(name)` or `bindTexture(name, ...)` to use the new uniform names.

### Modifying the Drawing Primitive
1. Change the `3` in `this.gl.drawArrays(this.gl.TRIANGLES, 0, 3)` within `draw()`.
2. If changing the vertex count, ensure the `vao` setup correctly supports the new count, though the current implementation assumes 3 vertices.

## Contracts & pitfalls
- The constructor strictly requires that both the vertex shader (`ShaderSources.vertex.fullscreen`) and the provided fragment shader (`fragUri`) exist within `EMBEDDED_SHADERS`.
- The `draw()` method assumes the VAO is correctly set up for drawing 3 vertices using `gl_VertexID`.
- The `uniform()` method caches uniform locations; subsequent calls for the same name will return the cached location without re-querying the GL context.
- The `dispose()` method must be called to prevent WebGL resource leaks (`program` and `vao`).

## Configuration
No configuration.
