# VertexArray (`src/shaders/vertex-array.ts`)

This class manages and caches the state of a Vertex Array Object (VAO) for a specific shader program and set of mesh buffers, ensuring efficient re-use of rendering state.

## Look here to
- determine when a new VAO needs to be created or when an existing one can be reused
- understand the dependency check performed before binding the VAO
- find the method to explicitly free the associated VAO resource
- see how the VAO is bound and unbound during rendering setup

## Not here
- The definition of `WebGLBuffers` or `WebGLProgram` (these are imported types).
- The implementation details of the `record` callback passed to `bind`.

## How it works
### Binding and Recording VAO
1. The `bind` method is called with a `program`, `buffers`, `instances`, and a `record` function.
2. It constructs a dependency array `now` containing the program, various buffer components (position, normal, uv, etc.), and instances.
3. It checks if the current VAO (`this.vao`) exists and if every element in `now` matches the previously recorded dependencies (`this.recorded`).
4. If dependencies match, `this.gl.bindVertexArray(this.vao)` is called, and the method returns early.
5. If dependencies differ, `this.destroy()` is called to clean up the old VAO, a new VAO is created via `this.gl.createVertexArray()`, it is bound, the provided `record()` function is executed, and `this.recorded` is updated to `now`.

### Unbinding VAO
1. The `unbind` method calls `this.gl.bindVertexArray(null)` to return control to the context's default array.

### Destroying VAO
1. The `destroy` method checks if `this.vao` is set, calls `this.gl.deleteVertexArray(this.vao)` if it is, and resets `this.vao` and `this.recorded` to null/empty.

## Changing it
### Modifying VAO Dependency Check
1. Modify the dependency array construction within `bind` to include new buffer components or state variables.
2. Ensure the corresponding state is tracked in `this.recorded` to maintain correct caching behavior.
3. If a new dependency is added, verify that the rendering pipeline logic correctly updates the buffers passed to `bind`.

### Changing VAO Lifecycle Management
1. Adjust the logic within `destroy` if resource cleanup needs to be more granular than deleting the entire VAO.
2. If the VAO should persist across certain state changes, modify the conditional check in `bind` to allow for partial updates instead of a full recreation.

## Contracts & pitfalls
- The `bind` method assumes the `record` callback correctly configures the necessary vertex attributes for the bound VAO.
- If `this.vao` is not null, calling `destroy()` must be done before attempting to re-bind or modify the state, as `destroy` resets `this.vao` and `this.recorded`.
- The dependency check relies on strict reference equality (`===`) for all buffer objects and the program object.
- The `unbind` method must be called when the VAO is no longer needed to prevent state leakage into other rendering passes.

## Configuration
No configuration.
