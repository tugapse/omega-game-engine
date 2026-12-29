# Shader (`src/shaders/shader.ts`)

This file manages the lifecycle of WebGL shader programs, handling source loading, compilation, linking, and the binding of associated vertex data buffers for rendering meshes.

## Look here to
- How to load and preprocess reusable GLSL functions referenced by `SHADER_FUNCTIONS`?
- What steps are required to compile and link a new shader program, including handling shared programs?
- How to initialize the GPU buffers (`WebGLBuffers`) for a `MeshData` object?
- How to set uniforms like `mat4`, `vec4`, or textures on an active shader?
- How to force a shader to recompile after changing its preprocessor `defines`?
- What are the differences between `uploadMesh` and `SharedMeshes.buffers` when initializing buffers?

## Not here
- The definition of `WebGLBuffers` structure: defined in `src/shaders/shader.ts`.
- The logic for instancing setup: handled by `core/render/instancing.ts`.
- The specific GLSL code for vertex/fragment stages: referenced via URIs in `ShaderSources`.
- The implementation of `ColorMaterial`: located in `materials/color-material.ts`.

## How it works
### Initializing Shader Program
1. Call `Shader.instanciate(gl, material)` to create a `Shader` instance.
2. Call `shader.initialize()` which internally calls `shader.build()`.
3. `build()` fetches vertex and fragment sources via `Resources.for().getShader()`.
4. It iterates over `Shader.SHADER_FUNCTIONS` to replace placeholders in the sources with actual GLSL code.
5. `editSource` is called to allow subclasses to modify the source.
6. `Shader.withDefines` prepends `#define` statements to the sources.
7. `ProgramQueue.run(link)` (or `link()` if `ProgramQueue.spread` is false) is executed.
8. `link()` checks for shared programs; if none, it calls `compileShader` for both stages, then `createProgram`.
9. `createProgram` links the shaders and binds uniform blocks like `CameraBlock`.

### Rendering a Single Mesh
1. Call `shader.initBuffers(gl, mesh)` to create and upload all necessary `WebGLBuffers` based on the `MeshData`.
2. Call `shader.bindVertexArray(instances, layout)` which sets up the `VertexArray` and calls `bindBuffers()`.
3. `bindBuffers()` calls `bindAttribute` for each attribute, linking the correct `WebGLBuffer` to the shader program's attribute location.
4. `shader.use()` activates the shader program.
5. `shader.gl.drawElementsInstanced()` is called using the bound buffers.

### Drawing an Instance Batch
1. Call `shader.drawBatch(batch, layout, mode)`.
2. This method temporarily overrides the shader's internal buffers (`this._buffers = batch.mesh`) and vertex array (`this.vertexArray = batch.array`).
3. `bindVertexArray` is called, which sets up the vertex array using the batch's buffer and potentially binds instance attributes via `Instancing.bind`.
4. `gl.drawElementsInstanced` is called using the batch's count and index data.
5. The shader's internal state is restored.

## Changing it
### Modifying Shader Includes/Functions
1. Update the URIs in `Shader.SHADER_FUNCTIONS` (which references `SHADER_INCLUDES`).
2. Ensure the corresponding GLSL files are available via the resource system.
3. Call `shader.recompile()` on affected instances to trigger a reload and relink.

### Adding a New Vertex Attribute Type
1. Define the new attribute in `ShaderUniformsEnum`.
2. Update `WebGLBuffers` interface in `src/shaders/shader.ts` to include the new buffer type.
3. Modify `uploadMesh` to create and populate the new buffer from `MeshData`.
4. Update `bindBuffers` to call `bindAttribute` for the new attribute, specifying its size, stride, and offset.
5. Update `bindSkinAttributes` if the attribute is related to skinning.

## Contracts & pitfalls
- Program Sharing: If `shareProgram` is true, the program is shared across contexts/instances; changes to uniforms must be managed carefully, as other shaders might rely on the state set by this instance.
- Recompilation: Calling `setDefine` or modifying sources requires calling `recompile()`, which is an asynchronous process managed by `LoadingWork` and can lead to temporary rendering using the old program while the new one builds.
- Buffer Ownership: If `mesh.sharesBuffers` is true, `destroy()` will not delete the buffers; they must be managed externally via `SharedMeshes`.
- Index Type Limit: `indexType` defaults to `UNSIGNED_SHORT` (16-bit) and switches to `UNSIGNED_INT` (32-bit) if `mesh.vertices.length > 0xffff`.

## Configuration
No configuration.
