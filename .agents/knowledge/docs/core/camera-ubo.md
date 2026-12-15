# CameraUBO (`src/core/camera-ubo.ts`)

This class manages the Uniform Buffer Object (UBO) used to pass the camera's view and projection matrices to all shaders in the rendering pipeline.

## Look here to
- How do I update the camera matrices on the GPU for the next frame?
- Where is the global binding point for camera data set?
- What is the required size of the data buffer for two mat4s?
- How do I ensure the UBO is correctly initialized with the WebGL context?

## Not here
- Shader definitions or matrix math implementations: handled by `gl-matrix`.
- The main render loop execution logic: this class only provides the `update` method.

## How it works
### Initialization Flow
1. An instance of `CameraUBO` is created, requiring a `WebGL2RenderingContext`.
2. A `WebGLBuffer` (`this.ubo`) is created and initialized with a `Float32Array` of size 32 (for two mat4s).
3. The buffer is bound to the `UNIFORM_BUFFER` target, and its data is set using `DYNAMIC_DRAW`.
4. The buffer is bound to the global binding point 0 using `gl.bindBufferBase`.

### Per-Frame Update Flow
1. The `update` method is called exactly once per frame.
2. The input `viewMatrix` is copied into the first 16 floats (offset 0) of `this.data`.
3. The input `projectionMatrix` is copied into the next 16 floats (offset 16) of `this.data`.
4. The buffer is bound, and `gl.bufferSubData` pushes the updated `this.data` array to the GPU.
5. The buffer is unbound.

## Changing it
### Changing the UBO Binding Point
1. Modify the `BINDING_POINT` constant within `CameraUBO`.
2. Ensure all consuming shaders are updated to look at the new binding point.
3. Update the `gl.bindBufferBase` call in the constructor to reflect the new point.

### Changing the Data Structure (e.g., adding a camera position)
1. Increase the size of `this.data` from 32 floats to accommodate the new data (e.g., 32 + 3 floats).
2. Update the constructor's `gl.bufferData` call to match the new byte length.
3. Update the `update` method to correctly pack the new data into the appropriate offset within `this.data`.

## Contracts & pitfalls
- The `update` method MUST be called exactly once per frame in the main render loop.
- The `BINDING_POINT` (0) is the global contract; shaders relying on this must use this index.
- The data layout is strictly: [viewMatrix (16 floats)] followed immediately by [projectionMatrix (16 floats)].
- The buffer is initialized with `DYNAMIC_DRAW`, implying frequent updates are expected.

## Configuration
No configuration.
