# Shader (`src/shaders/shader.ts`)

This file manages the lifecycle of WebGL shader programs, handling source loading, preprocessing (including includes and defines), compilation, linking, and binding of associated vertex data buffers.

## Look here to
- How to load reusable shader functions defined in `SHADER_FUNCTIONS` before rendering begins.
- How to create a new `Shader` instance using a specific `WebGL2RenderingContext` and `ColorMaterial`.
- How to modify the GLSL source code by injecting preprocessor defines (`#define`).
- How to ensure a shader program is shared across multiple instances for performance.
- How to upload mesh data into GPU buffers, handling both standard and packed mesh formats.
- How to bind the necessary vertex attributes and skinning data to the active shader program.

## Not here
- The definition of the underlying WebGL buffer structures: see [core/render/mesh-buffers.md].
- The specific logic for mesh data calculation (normals/tangents): see [core/mesh.md] and [core/model/model-data.ts].
- The mechanism for managing shared shader programs: see the static `sharedPrograms` map within this file.
- The definition of uniform names and types: see [enums/shader-uniforms.enum.md].

## How it works
### Initializing Shader Program
1. Call `Shader.preFetchFunctionsGlsl()` to ensure all reusable shader functions are loaded via [core/resources/resources.md].
2. Instantiate `Shader` using `Shader.instanciate(gl, material)`.
3. Call `initialize()`:
    a. Load vertex (`this.vertexUri`) and fragment (`this.fragUri`) sources via [core/resources/resources.md].
    b. Iterate over `Shader.SHADER_FUNCTIONS` and replace placeholders in the sources with loaded function texts.
    c. Apply custom source modifications via `editSource()`.
    d. Inject defines using `Shader.withDefines()`.
    e. If `shareProgram` is true, check `Shader.sharedPrograms` for an existing program based on the combined source key; if found, use it and exit initialization.
    f. If not shared, compile vertex and fragment shaders using `compileShader()`.
    g. Link them into a program using `createProgram()`, which also binds uniform blocks like 'CameraBlock'.
    h. If shared, register the new program in `Shader.sharedPrograms`.

### Uploading Mesh Buffers
1. Call `initBuffers(gl, mesh)`:
    a. Check `mesh.sharesBuffers` to determine if `SharedMeshes.buffers()` or `this.uploadMesh()` is used.
    b. If `this.uploadMesh()` is called:
        i. If `mesh` is not packed, calculate normals and tangents if missing.
        ii. Create and populate buffers for position, normal, UV, tangent, bitangent, and indices.
        iii. If `mesh` is `SkinnedMeshData`, create and populate joint and weight buffers.
        iv. Determine `indexType` based on vertex count (16-bit vs 32-bit).
        v. Return the `WebGLBuffers` structure.
2. The resulting buffers are stored in `this._buffers`.

### Rendering Setup
1. Call `bindVertexArray(instances)`:
    a. Creates or retrieves a `VertexArray` instance.
    b. Binds the vertex array, which internally calls `bindBuffers()` and potentially `Instancing.bind()` if instances are provided.
2. Call `bindBuffers()`:
    a. Binds all relevant buffers (position, normal, UV, etc.) to the active shader program using `bindAttribute()`.
    b. Calls `bindSkinAttributes()` if skinning data exists.
    c. Binds the index buffer to `gl.ELEMENT_ARRAY_BUFFER`.

## Changing it
### Changing Shader Source Includes
1. Modify the contents of files referenced in `Shader.SHADER_FUNCTIONS` (which points to [./shader-includes.ts]).
2. Ensure the function names used in the main `fragUri` or `vertexUri` match the keys in `SHADER_FUNCTIONS`.
3. Call `initialize()` on the `Shader` instance to trigger reloading and replacement of source text.

### Implementing Custom Shader Logic
1. Subclass `Shader` and override `editSource(source, stage)` to inject custom code before defines are applied.
2. Ensure any custom logic relies on properties set on the `Shader` instance (e.g., `this.defines`).
3. Call `recompile()` after modifying the source to trigger a full re-initialization.

### Changing Mesh Buffer Handling
1. Modify the logic within `uploadMesh()` to change how data is processed (e.g., adding a new attribute calculation).
2. Update the `WebGLBuffers` interface definition if a new buffer type is required.
3. Update `bindBuffers()` to correctly bind the new attribute using `bindAttribute()`.
4. If the change affects index size, update the logic determining `indexType` in `uploadMesh()`.

## Contracts & pitfalls
- `initialize()` must be called before `use()` or `bindVertexArray()` to ensure `this._shaderProgram` is valid.
- If `shareProgram` is true, the program is shared; destroying the `Shader` instance will *not* delete the underlying `WebGLProgram`.
- If `mesh.sharesBuffers` is true, the buffers are managed externally by `SharedMeshes` and `destroy()` will not delete them.
- `bindAttribute()` relies on `ProgramState.of(gl, this._shaderProgram)` to correctly map attribute names to locations; if the program changes, this state must be re-established.
- `recompile()` uses a recursive mechanism (`recompileAgain`) to prevent infinite loops during asynchronous recompilation.

## Configuration
No configuration.
