# CameraUBO (`src/core/camera-ubo.ts`)

This class manages the Uniform Buffer Object (UBO) used to share the camera's view and projection matrices across all shaders in the rendering pipeline.

## Look here to
- Where do I set up the global binding point for camera matrices in the rendering system?
- How do I ensure the camera matrices are updated correctly every frame?
- What is the required size of the data buffer for two `mat4` matrices?
- How do I release the WebGL buffer resources when the camera system is shut down?

## Not here
- Shader definitions or uniform locations: These are managed by the shaders themselves, which read from the binding point.
- Matrix calculation logic: The `mat4` inputs must be calculated externally before calling `update`.

## How it works
### Initialization Flow
1. A `CameraUBO` instance is created, requiring a `WebGL2RenderingContext`.
2. A `WebGLBuffer` (`this.ubo`) is created and initialized with a `Float32Array` of size 32 (for two `mat4`s).
3. The buffer is bound to `UNIFORM_BUFFER` and its data is uploaded using `DYNAMIC_DRAW`.
4. The buffer is bound to the global binding point `0` via `bindBufferBase`.

### Frame Update Flow
1. The `update` method is called exactly once per frame.
2. The input `viewMatrix` is copied into the first 16 floats of `this.data`.
3. The input `projectionMatrix` is copied into the next 16 floats (offset 16) of `this.data`.
4. `bufferSubData` pushes the updated `this.data` array to the GPU buffer.
5. `bind()` is called to ensure the buffer remains bound at the global binding point `0`.

## Changing it
### Changing the data structure (e.g., adding a fourth matrix)
1. Modify the `data` array initialization in the constructor from size 32 to the new required size.
2. Update the offset logic in the `update` method to correctly place the new matrix data.
3. Ensure any dependent shaders are updated to expect the new data layout.

## Contracts & pitfalls
- The `update` method must be called EXACTLY ONCE per frame in the main render loop.
- The `BINDING_POINT` (0) is the fixed global point all shaders must reference.
- The buffer is set to `DYNAMIC_DRAW`, implying frequent, small updates are expected.
- The `update` method assumes the input matrices are valid `mat4` structures compatible with `gl-matrix`'s layout.

## Configuration
No configuration.
