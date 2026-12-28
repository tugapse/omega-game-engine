# Shader (`src/shaders/shader.ts`)

This file manages the lifecycle, compilation, and usage of WebGL shader programs, handling vertex attributes, uniforms, and resource sharing for rendering.

## Look here to
- How to pre-fetch all reusable shader functions defined in `SHADER_FUNCTIONS`?
- How to create a new `Shader` instance using a specific `ColorMaterial`?
- What steps are required to load and compile a shader program from URI sources?
- How to bind mesh buffers (position, normal, UV, etc.) to the active shader program?
- How to handle shared shader programs to prevent redundant compilation?
- How to force a shader to recompile due to changes in its defines?

## Not here
- The definition of `WebGLBuffers` structure: defined in `src/shaders/shader.ts`.
- The specific GLSL source code templates: referenced via `SHADER_INCLUDES` in `src/shaders/shader.ts`.
- The logic for instance layout binding: handled by `core/render/instancing.ts`.
- The specific implementation of `ColorMaterial`: defined in `materials/color-material.ts`.

## How it works
### Initializing a Shader
1. Call `Shader.instanciate(gl, material)` to create a new `Shader` instance.
2. Call `shader.initialize()` which tracks the build process via `core/loading/loading-work.ts`.
3. `build()` fetches vertex and fragment sources using `core/resources/resources.ts`.
4. It iterates over `Shader.SHADER_FUNCTIONS` to replace placeholders in the sources.
5. `editSource` and `Shader.withDefines` modify the sources based on `this.defines`.
6. `ProgramQueue.run(link)` or `link()` is called to compile and link the program.
7. `link()` checks for shared programs; if found, it uses the existing one and sets `usesSharedProgram = true`.
8. If not shared, it compiles individual shaders via `compileShader` and links them via `createProgram`.

### Rendering a Batch
1. Call `shader.bindVertexArray(instances, layout)` to set up the vertex array object, which internally calls `bindBuffers()`.
2. `bindBuffers()` calls `bindAttribute` for each vertex attribute, setting up the pointers based on `WebGLBuffers`.
3. If instancing is used, `Instancing.bind` is called within `bindVertexArray`.
4. Call `shader.drawBatch(batch, layout, mode)` to execute the draw call using `gl.drawElementsInstanced`.

### Updating Data
1. To update vertex data, call `shader.setBuffer(buffer, values)` which uses `gl.bufferData` on the bound `ARRAY_BUFFER`.
2. To update index data, call `shader.setIndices(values)` which uses `gl.bufferData` on the bound `ELEMENT_ARRAY_BUFFER`.

## Changing it
### Modifying Shader Includes
1. Update the mapping in `Shader.SHADER_FUNCTIONS` (which references `SHADER_INCLUDES`).
2. Ensure the corresponding GLSL files are available for `core/resources/resources.ts` to load.
3. Call `shader.recompile()` on instances using the affected sources to apply changes.

### Changing Vertex Attribute Layout
1. Modify the `InterleavedLayout` structure or the data provided in `MeshData`.
2. Update the calls within `Shader.bindBuffers()` to reflect new attribute names or offsets.
3. If using packed meshes, ensure `SharedMeshes.uploadPacked` handles the new layout correctly.

### Altering Shader Sharing Logic
1. Modify the condition in `link()` that determines when `share` is true (e.g., changing `this.shareProgram || this.isBuiltIn`).
2. If changing how sharing works, review `Shader.sharedPrograms` usage in `link()` and `createProgram()`.

## Contracts & pitfalls
- `initialize()` must be called before `use()` to ensure `_shaderProgram` is valid.
- If `shareProgram` is true, the program is shared across contexts/instances, meaning uniforms set by one shader instance might be overwritten by another instance using the same program without explicit re-setting.
- `bindBuffers()` relies on `_buffers` being correctly populated by `initBuffers()` or `sharedBuffersOf()`.
- If `mesh.vertices.length > 65535`, `indexType` must be `gl.UNSIGNED_INT` (0x1406) for correct indexing, which is determined in `uploadMesh`.
- Calling `destroy()` on a shared program instance will not delete the underlying `WebGLProgram` if `usesSharedProgram` is true.

## Configuration
No configuration.
