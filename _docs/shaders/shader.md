## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Shader** | [src/shaders/shader.ts](/src/shaders/shader.ts) |

This component is responsible for managing the lifecycle of WebGL shader programs. It handles the loading, compilation, linking, and configuration of vertex and fragment shaders, allowing for the definition and application of rendering logic within a WebGL context. It abstracts the complexities of GLSL preprocessing, including injecting custom defines and including reusable shader functions via a static map.

Architecturally, the `Shader` class acts as a core rendering resource manager. It integrates with `ColorMaterial` to set material-specific uniforms, utilizes `MeshData` to manage the transfer of vertex attributes (position, normal, UV, etc.) into GPU buffers, and interacts with `Resources` for asynchronous shader source loading. It fits into the rendering pipeline as a stateful object that dictates how geometry is drawn.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `WebGLBuffers` | Interface | Defines the structure for WebGL buffers associated with a mesh, including slots for position, normal, UV, and skinning data. |
| `Shader` | Class | Manages the creation, compilation, and usage of WebGL shader programs. Inherits from [JsonSerializable](/src/core/json-serializable.md). |
| `Shader.SHADER_FUNCTIONS` | Static Property | A map providing string keys to URLs for reusable shader function files used during preprocessing. |
| `Shader.preFetchFunctionsGlsl()` | Static Method | Iterates through `SHADER_FUNCTIONS` and pre-fetches the associated GLSL source files using [Resources](/src/core/resources/resources.md). |
| `Shader.instanciate()` | Static Method | Creates and returns a new `Shader` instance, requiring a `WebGL2RenderingContext` and a `ColorMaterial`. |
| `shaderProgram` | Getter | Returns the compiled and linked `WebGLProgram` instance. |
| `initialized` | Getter | Returns a boolean indicating if the shader has successfully completed initialization. |
| `buffers` | Getter | Returns the `WebGLBuffers` structure containing the created GPU buffers. |
| `defines` | Property | An array of strings used as preprocessor defines injected into the GLSL sources before compilation. |
| `shareProgram` | Property | If true, attempts to reuse an existing shader program based on source and defines, preventing redundant compilation. |
| `indexType` | Property | Specifies the type of index buffer (`UNSIGNED_SHORT` or `UNSIGNED_INT`) based on mesh vertex count. |
| `constructor(gl, material, fragUri, vertexUri)` | Constructor | Initializes the shader instance with the rendering context, material, and source file URIs. |
| `initialize()` | Method | Asynchronously loads, preprocesses, compiles, and links the vertex and fragment shaders. Returns true on success. |
| `withDefines(source, defines)` | Static Method | Prepends `#define` directives immediately after the `#version` line in a GLSL source string. |
| `initBuffers(gl, mesh)` | Method | Creates and populates all necessary WebGL buffers (position, normal, UV, indices, etc.) from a given [MeshData](/src/core/mesh.md) object. |
| `bindBuffers()` | Method | Binds the stored WebGL buffers to the active shader program's vertex attribute locations. |
| `bindSkinAttributes(program)` | Method | Specifically binds the joint and weight buffers for skinned meshes to the correct attribute locations. |
| `use()` | Method | Activates the shader program on the WebGL context. |
| `release()` | Method | Placeholder for resource cleanup. |
| `loadDataIntoShader()` | Method | Sets uniforms on the shader based on the associated `ColorMaterial`, assuming the material is a `ColorMaterial`. |
| `setMat4(name, value)` | Method | Sets a 4x4 matrix uniform. |
| `setMat3(name, value)` | Method | Sets a 3x3 matrix uniform. |
| `setVec4(name, vec)` | Method | Sets a 4-component vector uniform. |
| `setVec3(name, vec)` | Method | Sets a 3-component vector uniform. |
| `setVec2(name, vec)` | Method | Sets a 2-component vector uniform. |
| `setFloat(name, num)` | Method | Sets a single float uniform. |
| `setInt(name, num)` | Method | Sets an integer uniform. |
| `setTexture(name, texture, textureIndex)` | Method | Binds a specific [Texture](/src/textures/texture.md) to a uniform sampler slot. |
| `setBuffer(buffer, values)` | Method | Updates the data in an existing `ARRAY_BUFFER` with new vertex data. |
| `setIndices(values)` | Method | Updates the data in the element array buffer (`ELEMENT_ARRAY_BUFFER`). |
| `recompile()` | Method | Resets the initialized state and calls `initialize()` to rebuild the shader program. |
| `destroy()` | Method | Deletes all associated WebGL buffers and the shader program from the GPU. |
| `toJsonObject()` | Method | Serializes the shader instance state into a `JsonSerializedData` object. |
| `fromJson(jsonObject)` | Method | Deserializes the shader instance state from a `JsonSerializedData` object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The initialization process involves fetching GLSL sources asynchronously, performing string replacements based on static function definitions (`SHADER_FUNCTIONS`), injecting preprocessor directives (`defines`), and then compiling and linking the shaders. Program sharing logic checks for identical source strings before compilation. Buffer initialization involves iterating over mesh data and using `gl.bufferData` to upload geometry data to GPU memory. Uniform setting methods abstract the `gl.getUniformLocation` and subsequent `gl.uniform*` calls.
- **Side Effects:** Interacts heavily with the WebGL context (`gl`) by creating, binding, compiling, linking, and deleting shaders and buffers. It reads external resources asynchronously via [Resources](/src/core/resources/resources.md).
- **Error Handling:** Compilation errors are caught by checking `gl.getShaderParameter(shader, gl.COMPILE_STATUS)`, logging detailed error information, and returning `null` if compilation fails. Program linking errors are caught by checking `gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)`, logging the info log, and returning `null` if linking fails.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`, `uuid`
- **Internal:** [Resources](/src/core/resources/resources.md), [MeshData](/src/core/mesh.md), [ShaderUniformsEnum](/src/enums/shader-uniforms.enum.md), [JsonSerializable](/src/core/json-serializable.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md), [ColorMaterial](/src/materials/color-material.md), [Texture](/src/textures/texture.md), [ObjectInstanciator](/src/core.md), [ShaderSources](/src/shaders/shader-sources.ts), [SkinnedMeshData](/src/core/model/model-data.md)