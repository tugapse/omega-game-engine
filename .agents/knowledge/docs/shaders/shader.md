# Shader (`src/shaders/shader.ts`)

This file manages the lifecycle of WebGL shader programs, handling source loading, compilation, linking, buffer binding, and uniform setting for rendering geometry.

## Look here to
- How to load and compile a shader program using `Shader.instanciate`?
- What defines the structure of the GPU buffers associated with a shader (`WebGLBuffers`)?
- How to ensure reusable shader functions are pre-loaded by the resource manager?
- How to change the shader's behavior based on preprocessor defines (e.g., enabling skinning)?
- How to bind vertex attributes for standard or packed mesh data?
- What is the process for sharing a compiled program across multiple `Shader` instances?

## Not here
- The definition of `WebGLBuffer` or `WebGLProgram`: These are native WebGL types.
- The logic for calculating mesh normals or tangents: Handled within `MeshData` methods (e.g., `mesh.calculateNormals()`).
- The structure of instance data: Defined in `core/render/instancing.ts` ([core/render/instancing.md]).
- The specific uniform locations: Managed by `ProgramState` ([core/render/program-state.md]).

## How it works
### Initializing Shader Program
1. Call `Shader.instanciate(gl, material)` to create a new `Shader` instance.
2. Call `shader.initialize()`:
    a. Load vertex (`this.vertexUri`) and fragment (`this.fragUri`) sources using `Resources.for().getShader()`.
    b. Iterate through `Shader.SHADER_FUNCTIONS` to replace placeholders in the sources with actual GLSL code.
    c. Apply `this.defines` using `Shader.withDefines()`.
    d. If `this.shareProgram` is true, check `Shader.sharedPrograms` for an existing program; if found, use it and exit initialization.
    e. If not shared, compile vertex and fragment shaders using `compileShader()`.
    f. Link shaders into a `WebGLProgram` using `createProgram()`.
    g. If sharing is enabled, register the new program in `Shader.sharedPrograms`.

### Rendering a Batch of Instances
1. Call `shader.drawBatch(batch, layout, mode)`:
    a. Temporarily set `this._buffers` to `batch.mesh` and `this.vertexArray` to `batch.array`.
    b. Call `this.bindVertexArray(batch.buffer, layout)` to set up the VAO and bind buffers.
    c. Execute `this.gl.drawElementsInstanced()` using batch data.
    d. Restore `this._buffers` and `this.vertexArray` to their previous state.

### Uploading Mesh Data to GPU
1. Call `shader.initBuffers(gl, mesh)`:
    a. Check `mesh.sharesBuffers`. If true, use `SharedMeshes.buffers` to get shared buffers.
    b. Otherwise, call `this.uploadMesh(gl, mesh)` to create and populate buffers for the instance.
    c. Store the resulting buffers in `this._buffers` and set `this.indexType`.

## Changing it
### Modifying Shader Source Includes
1. Update the GLSL code referenced in `Shader.SHADER_FUNCTIONS` (which points to files in `SHADER_INCLUDES`).
2. Ensure the corresponding URI in the `Shader` constructor (`fragUri` or `vertexUri`) is correct.
3. Call `shader.recompile()` to force reloading and recompilation of the program.

### Enabling/Disabling Skinning Support
1. Set `mesh.sharesBuffers = true` on the `MeshData` instance being rendered.
2. Ensure the `MeshData` instance is an instance of `SkinnedMeshData` if joint/weight buffers are required.
3. Call `shader.initBuffers()` on the mesh.
4. The `bindBuffers()` method will automatically handle binding `joints` and `weights` if they exist in `this._buffers`.

### Changing Index Buffer Type for Large Meshes
1. Modify the condition in `uploadMesh()`: `const wide = mesh.vertices.length > 0xffff;`.
2. If the threshold needs changing, update `0xffff` to the new vertex count limit.
3. This affects the `indexType` property set on the `Shader` instance.

## Contracts & pitfalls
- If `shareProgram` is true, the program is never deleted by `destroy()` unless the context is destroyed, as it is managed statically via `Shader.sharedPrograms`.
- Calling `bindBuffers()` without first calling `initBuffers()` will result in null buffers being bound, potentially causing rendering failure.
- If `mesh.sharesBuffers` is true, `destroy()` will not delete the buffers; they must be managed externally by `SharedMeshes`.
- `recompile()` is asynchronous; subsequent calls to `use()` before initialization completes might use the old program state or fail.
- `bindAttribute` relies on `ProgramState.of(this.gl, this._shaderProgram)` being valid; do not call it before `initialize()` succeeds.

## Configuration
No configuration.
