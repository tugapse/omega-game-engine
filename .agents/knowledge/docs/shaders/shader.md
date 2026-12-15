# Shader (`src/shaders/shader.ts`)

This file manages the lifecycle of WebGL shader programs, handling the loading, preprocessing, compilation, and binding of vertex and fragment shaders for rendering geometry.

## Look here to
- How to force a shader to use a shared program instance across multiple objects?
- Where to modify the GLSL source code by injecting reusable functions like fog or lighting?
- How to correctly initialize the buffers (position, normal, UV, etc.) for a mesh, especially for packed or skinned data?
- What are the specific steps to ensure a shader compiles correctly, including checking for HTML prefixes in sources?
- How to set custom vertex attributes when using interleaved layouts?

## Not here
- The definition of the `WebGLBuffers` structure itself (it is an interface).
- The logic for calculating normals or tangents (handled by `MeshData` methods).
- The actual WebGL context setup (passed in via constructor).
- The specific logic for packed mesh data upload (handled by `uploadPacked` in [core/render/mesh-buffers.ts](/core/render/mesh-buffers.md)).

## How it works
### Initialization Flow
1. Call `Shader.preFetchFunctionsGlsl()` to ensure all reusable shader functions are available via [core/resources/resources.ts](/core/resources/resources.md).
2. Instantiate the shader using `Shader.instanciate(gl, material)`.
3. Call `initialize()`:
    a. Load vertex and fragment sources using [core/resources/resources.ts](/core/resources/resources.md).
    b. Iterate over `Shader.SHADER_FUNCTIONS` keys; if a function name is found in the fragment source, replace the placeholder with the actual GLSL text.
    c. Apply preprocessor defines using `Shader.withDefines()` to both sources.
    d. If `shareProgram` is true, check `Shader.sharedPrograms` for an existing program matching the combined source key; if found, use it and exit initialization.
    e. If no shared program exists, compile the vertex and fragment shaders using `compileShader()`.
    f. Create and link the program using `createProgram()`, which also binds uniform blocks like 'CameraBlock'.
    g. If `shareProgram` is true, register the new program in `Shader.sharedPrograms`.
    h. Set `_initialized` to true.

### Buffer Setup Flow
1. Call `initBuffers(gl, mesh)`:
    a. Check `mesh.sharesBuffers`. If true, call `sharedMeshBuffers()` which delegates to `uploadPacked` or `uploadMesh`.
    b. If false, call `uploadMesh(gl, mesh)`.
    c. Store the resulting buffers and the `indexType` in the instance state.

### Rendering Flow
1. Call `use()`: Sets the shader program via `gl.useProgram()`.
2. Call `bindBuffers()`: Binds all necessary buffers (position, normal, UV, etc.) to the active program using `bindAttribute()`.
3. Call `bindSkinAttributes()`: Binds joint and weight buffers if the mesh is `SkinnedMeshData`.
4. Call `loadDataIntoShader()`: Uses the associated `ColorMaterial` to set uniforms like `U_MAT_COLOR`.
5. Set other uniforms (e.g., `setMat4`, `setVec4`) using the program's location.

## Changing it
### Modifying Shader Preprocessing Logic
1. Change the definitions in `Shader.SHADER_FUNCTIONS` map in `src/shaders/shader.ts` to point to new GLSL function URIs.
2. Ensure the new URIs are correctly registered in [core/resources/resources.ts](/core/resources/resources.md) if they are not already managed.
3. Update the logic in `initialize()` if the replacement mechanism needs to change from simple string replacement.

### Implementing a New Mesh Attribute (e.g., Color)
1. Update the `WebGLBuffers` interface in `src/shaders/shader.ts` to include the new attribute (e.g., `color: WebGLBuffer | null`).
2. Modify `uploadMesh()` to create and populate the new buffer based on `MeshData` properties.
3. Update `bindBuffers()` to call `bindAttribute()` for the new attribute, specifying its size and offset.
4. Update `ShaderUniformsEnum` in [enums/shader-uniforms.enum.ts](/enums/shader-uniforms.enum.md) to define the corresponding attribute name.

## Contracts & pitfalls
- `shareProgram` logic relies on the exact string concatenation of `vsSource` and `fsSource` being unique for a given context; changes to source generation must be coordinated.
- `initialize()` relies on `Resources.for().getShader(uri)` succeeding for all referenced URIs.
- `initBuffers` assumes that if `mesh.sharesBuffers` is true, the correct specialized upload function (`uploadPacked` or `sharedMeshBuffers`) is available and handles the data correctly.
- `bindAttribute` relies on `gl.getAttribLocation` returning a valid index; if the shader source changes and the attribute name is removed, the binding will silently fail for that attribute.
- `indexType` defaults to `0x1403` (UNSIGNED_SHORT) unless `mesh.vertices.length > 0xffff`, in which case it switches to `gl.UNSIGNED_INT`.

## Configuration
No configuration.
