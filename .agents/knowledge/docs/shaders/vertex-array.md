# VertexArray (`src/shaders/vertex-array.ts`)

This file manages the state and binding of a Vertex Array Object (VAO) for a single shader program, ensuring the VAO is only re-recorded when its underlying dependencies (program, buffers, instances) change.

## Look here to
- How to force a re-recording of the VAO when the mesh buffers change.
- Where to call `bind` to set up the VAO for rendering a specific mesh.
- How to safely release the VAO resources using `destroy`.
- What dependencies must match exactly for the VAO to be considered valid for reuse.

## Not here
- The definition of `WebGLBuffers` or `WebGLProgram` structures ([./shader.md](src/shaders/shader.md)).
- The logic for actually recording the attributes, which is passed in via the `record` callback.

## How it works
### Initializing and Binding the VAO
1. An instance of `VertexArray` is created, requiring a `WebGL2RenderingContext` (`gl`).
2. The `bind` method is called, accepting the `program`, `buffers`, `instances`, and a `record` function.
3. The method constructs a dependency list (`now`) containing the program, all buffer components (position, normal, uv, etc.), and instances.
4. It checks if the current VAO (`this.vao`) exists and if every element in `now` matches the previously recorded dependencies (`this.recorded`).
5. If dependencies match, `this.gl.bindVertexArray(this.vao)` is called, and the method returns immediately.
6. If dependencies differ, `this.destroy()` is called to clean up the old VAO, a new VAO is created (`this.vao = this.gl.createVertexArray()`), bound, the provided `record()` function is executed to set up the new state, and `this.recorded` is updated to `now`.

### Unbinding the VAO
1. The `unbind` method calls `this.gl.bindVertexArray(null)` to return the context to its default state.

### Destroying the VAO
1. The `destroy` method checks if `this.vao` exists, calls `this.gl.deleteVertexArray(this.vao)`, and resets `this.vao` and `this.recorded` to null/empty.

## Changing it
### Modifying the dependency check for VAO reuse
1. Modify the comparison logic within `bind` to include or exclude specific buffer components from the `now` array.
2. Ensure that any change to the dependency list requires updating the `this.recorded` structure to match the new comparison logic.

### Implementing a custom VAO lifecycle hook
1. Add a new method to `VertexArray` that accepts a callback.
2. Inside this new method, call `this.destroy()` before executing the callback, and then call `this.vao = this.gl.createVertexArray()` afterwards to enforce a fresh state.

## Contracts & pitfalls
- The `record` function passed to `bind` must correctly configure the VAO state for the given `program` and `buffers` when called.
- If `bind` is called with different dependencies, the old VAO is destroyed, meaning any state relying on the old VAO binding is lost.
- `unbind` must be called when rendering is complete to prevent the VAO from being unintentionally active.
- The dependency check relies on strict equality (`===`) for all buffer components; changes in buffer structure or type will force a re-recording.

## Configuration
No configuration.
