## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| CameraUBO | [src/core/camera-ubo.ts](/src/core/camera-ubo.ts) |

This component manages the Uniform Buffer Object (UBO) used to pass camera transformation data (view and projection matrices) from the CPU to the GPU. Its primary responsibility is to encapsulate the necessary WebGL context, buffer creation, and the logic required to efficiently upload per-frame camera matrices to the graphics pipeline.

It serves as a critical data service within the rendering subsystem. By centralizing camera data into a single, globally bound UBO (at binding point 0), it allows all shaders to access the current camera state without needing individual uniform setters, promoting efficient, high-throughput rendering passes.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CameraUBO` | Class | Manages the GPU buffer for camera matrices. Requires a `WebGL2RenderingContext` upon instantiation. |
| `BINDING_POINT` | Readonly Property | Defines the fixed global binding point (0) where the UBO is bound for shader access. |
| `update(viewMatrix: mat4, projectionMatrix: mat4): void` | Method | Updates the internal `Float32Array` with the provided view and projection matrices and pushes the modified data to the GPU buffer. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor initializes a 32-float buffer (sufficient for two `mat4`s) and binds it to the global binding point 0. The `update` method uses `Float32Array.set()` to pack the two input matrices sequentially into the data array (view matrix at offset 0, projection matrix at offset 16) before using `gl.bufferSubData` to upload the changes to the GPU.
- **Side Effects:** Interacts heavily with the WebGL2RenderingContext (`gl`), creating and manipulating GPU buffers (`WebGLBuffer`) and binding them to the rendering pipeline.
- **Error Handling:** No explicit error handling is implemented; buffer creation relies on the non-null assertion operator (`!`).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** None