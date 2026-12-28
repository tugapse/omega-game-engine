# Shader (`src/shaders/shader.ts`)

This file manages the lifecycle, compilation, and runtime usage of WebGL shader programs, handling vertex attribute binding, uniform setting, and resource sharing.

## Look here to
- How to load and compile a shader program from specific vertex and fragment URIs?
- Where to modify the GLSL source code using preprocessor defines (e.g., `SKINNED`)?
- How to ensure a shader program is shared across multiple instances for performance?
- What steps are required to initialize the GPU buffers for a given `MeshData` object?
- How to bind vertex attributes, including handling interleaved layouts?
- How to force a shader to recompile when its defines change?

## Not here
- The definition of `WebGLBuffers` structure: defined in this file.
- The implementation of `MeshData` or `PackedMeshData`: see [core/mesh.md] and [core/packed-mesh.md].
- The specific uniform values for rendering: these are set via methods like `setMat4` and rely on [enums/shader-uniforms.enum.md].
- The logic for creating the `VertexArray`: see [./vertex-array.md].

## How it works
### Initializing a Shader Program
1. Call `Shader.instanciate(gl, material)` to create a new `Shader` instance.
2. Call `initialize()`:
    a. Load vertex (`this.vertexUri`) and fragment (`this.fragUri`) sources using `Resources.for().getShader()`.
    b. Iterate over `Shader.SHADER_FUNCTIONS` to replace placeholders in the sources with actual GLSL code.
    c. Apply `this.defines` to both sources using `Shader.withDefines()`.
    d. Check `this.shareProgram` or `this.isBuiltIn` to see if a shared program exists in `Shader.sharedPrograms`. If found, use it and set `this.usesSharedProgram = true`.
    e. If no shared program, compile the vertex and fragment shaders using `compileShader()`.
    f. Link the shaders into a `WebGLProgram` using `createProgram()`.
    g. If sharing is enabled, register the new program in `Shader.sharedPrograms`.
    h. Set `this._initialized = true`.

### Binding Buffers for Drawing
1. Call `bindVertexArray(instances, layout)`:
    a. Creates or retrieves the `VertexArray` instance.
    b. Binds the program and sets up the vertex array callback.
    c. The callback executes `bindBuffers()` and conditionally calls `Instancing.bind()` if instances are provided.
2. `bindBuffers()`:
    a. Binds the necessary buffers (`position`, `normal`, `uv`, etc.) using `bindAttribute()`.
    b. Calls `bindSkinAttributes()` if the mesh is skinned.
    c. Binds the index buffer to `gl.ELEMENT_ARRAY_BUFFER`.

### Drawing an Instance Batch
1. Call `drawBatch(batch, layout, mode)`:
    a. Overwrites `this._buffers` and `this.vertexArray` with the batch's data.
    b. Calls `bindVertexArray(batch.buffer, layout)` to set up the drawing state.
    c. Executes `gl.drawElementsInstanced()` using the batch's count.
    d. Restores `this._buffers` and `this.vertexArray` to their previous state.

## Changing it
### Changing the Shader Source Includes
1. Modify the URIs in the `ShaderSources` object (referenced by `this.fragUri` and `this.vertexUri`) if you want to change the default sources.
2. If you want to add a new reusable function, update the `SHADER_FUNCTIONS` map in `Shader.SHADER_FUNCTIONS` (which points to `SHADER_INCLUDES`).
3. Ensure `Shader.preFetchFunctionsGlsl()` is called early in the application startup to load the new resource.

### Adding a New Preprocessor Define
1. Call `setDefine(name, true)` on the `Shader` instance before calling `initialize()`.
2. If the shader is already initialized, call `setDefine(name, true)` which triggers `recompile()`.
3. If the shader is shared, the new program will be registered in `Shader.sharedPrograms` under a new key derived from the updated source strings.

### Modifying Buffer Upload Logic
1. To change how mesh data is uploaded, modify `uploadMesh()` or `SharedMeshes.buffers()` within `initBuffers()`.
2. If you need to support a new mesh type, update the conditional logic within `uploadMesh()` to handle the new type's data structure.

## Contracts & pitfalls
- If `shareProgram` is true, the program is shared across all shaders with the same sources/defines; modifying one instance's uniforms does not affect others unless explicitly managed via `ownUniforms`.
- If `shareProgram` is true, calling `destroy()` on an instance will *not* delete the shared program.
- `initBuffers()` relies on `mesh.calculateNormals()` and `mesh.calculateTangentsAndBitangents()` being available on `MeshData` instances if normals/tangents are missing.
- The `indexType` defaults to `UNSIGNED_SHORT` (0x1403) unless `mesh.vertices.length > 0xffff`, in which case it switches to `UNSIGNED_INT`.
- If `initialize()` fails, `this._initialized` remains false, and `use()` will do nothing until successful initialization or recompilation.

## Configuration
No configuration.
