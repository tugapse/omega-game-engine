# Shader (`src/shaders/shader.ts`)

This file manages the lifecycle of WebGL shader programs, handling source loading, compilation, linking, and the binding of associated mesh data buffers for rendering.

## Look here to
- How to load and compile a custom shader program using `Shader.instanciate`.
- Where to modify the GLSL source by injecting preprocessor defines (`defines` array).
- How to ensure a shader program is shared across multiple instances for performance (`shareProgram`).
- How to upload mesh geometry data (vertices, normals, UVs, indices) to the GPU buffers (`initBuffers`).
- How to set uniform values (e.g., color, matrices, textures) on an active shader program.

## Not here
- The definition of the underlying geometry structures: `MeshData` ([core/mesh.md]) and `SkinnedMeshData` ([core/model/model-data.md]).
- The mechanism for fetching shader source files: `Resources.for().getShader()` ([core/resources/resources.md]).
- The specific definitions of shader uniform locations: `ShaderUniformsEnum` ([enums/shader-uniforms.enum.md]).

## How it works
### Shader Initialization Flow
1. Call `Shader.instanciate(gl, material)` to create a new `Shader` instance.
2. Call `initialize()`:
    a. Fetch vertex (`vertexUri`) and fragment (`fragUri`) sources using `Resources.for().getShader()`.
    b. Iterate over `Shader.SHADER_FUNCTIONS` keys; if a key is found in the fragment source, replace it with the corresponding loaded GLSL text.
    c. Apply preprocessor defines using `Shader.withDefines(source, this.defines)` to both sources.
    d. If `shareProgram` is true, attempt to retrieve a shared program using the combined source key; if found, set `_shaderProgram` and return `true`.
    e. If not shared, compile the vertex and fragment sources using `compileShader()`.
    f. If compilation succeeds, create the program using `createProgram()`, which handles uniform block binding for 'CameraBlock', 'LightsBlock', and 'ShadowsBlock'.
    g. If `shareProgram` was true and a program was successfully created, register it in `Shader.sharedPrograms`.
    h. Set `_initialized = true` and return `true`.

### Buffer Setup Flow
1. Call `initBuffers(gl, mesh)`:
    a. Ensure normals are calculated if missing, then calculate tangents and bitangents on the `mesh` object.
    b. Create and populate `WebGLBuffer`s for position, normal, UV, tangent, and bitangent, using `gl.bufferData` with `gl.STATIC_DRAW`.
    c. If `mesh` is `SkinnedMeshData`, create and populate buffers for joints and weights.
    d. Determine `indexType` based on vertex count (`> 0xffff`) and create the index buffer, using `Uint32Array` or `Uint16Array` accordingly.
    e. Store the resulting buffers in `this._buffers`.

### Rendering Preparation Flow
1. Call `bindBuffers()`:
    a. For each attribute (Position, Normal, UV, Tangent, Bitangent), retrieve the location from `_shaderProgram` and configure the corresponding vertex attribute pointer using `gl.vertexAttribPointer` and `gl.enableVertexAttribArray`.
    b. Call `bindSkinAttributes()` if skinning data exists, configuring `a_joints` (using `gl.vertexAttribIPointer`) and `a_weights`.
    c. Bind the index buffer to `gl.ELEMENT_ARRAY_BUFFER`.
2. Call `use()`: Sets the active program using `gl.useProgram(this._shaderProgram)`.

## Changing it
### Modifying Shader Inclusion Logic
1. Modify `Shader.SHADER_FUNCTIONS` in `src/shaders/shader.ts` to map new include keys to new GLSL source files.
2. Update the corresponding fragment source URI (`fragUri`) in the calling code to use the new include key.
3. Ensure the new GLSL functions are correctly structured to be replaced by the preprocessor logic in `initialize()`.

### Changing Vertex/Fragment Source Defaults
1. Update the default URIs in the `constructor` signature (`fragUri` and `vertexUri`) in `src/shaders/shader.ts`.
2. If the change affects how the shader is used, update the calling code that instantiates the `Shader`.

## Contracts & pitfalls
- The `initialize()` method relies on `Resources.for().getShader()` successfully resolving the URIs; failure results in `false` return.
- If `shareProgram` is true, the program is only shared if the exact combination of `vsSource` and `fsSource` (after includes/defines) matches a previously registered key in `Shader.sharedPrograms`.
- `initBuffers` assumes that if `mesh.providedNormals` is false, `mesh.calculateNormals()` will correctly generate them.
- `bindBuffers` relies on `ShaderUniformsEnum` providing correct attribute locations; if an attribute location is -1, the corresponding attribute is disabled.
- `createProgram` hardcodes uniform block bindings for 'CameraBlock', 'LightsBlock', and 'ShadowsBlock' at binding indices 0, 1, and 2 respectively.

## Configuration
No configuration.
