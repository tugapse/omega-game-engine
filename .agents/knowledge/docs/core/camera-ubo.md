# CameraUBO (`core/camera-ubo.ts`)

This class manages and updates the Uniform Buffer Object (UBO) on the GPU, providing the view and projection matrices to all shaders via a fixed binding point.

## Look here to
- Change the size of the data buffer to accommodate more matrices.
- Modify the binding point used by shaders to access camera data.
- Implement a different update strategy for the camera matrices.
- Ensure the matrices are packed correctly into the `Float32Array`.

## Not here
- Shader definitions or uniform variable declarations are handled in the shaders themselves.
- The main render loop structure is external to this class.

## How it works
### Initialization
1. A `WebGL2RenderingContext` (`gl`) is passed to the constructor.
2. A `WebGLBuffer` (`ubo`) is created.
3. A `Float32Array` (`data`) of size 32 (for two `mat4`s) is initialized.
4. The buffer is created, bound to `UNIFORM_BUFFER`, and initialized with the data length using `gl.DYNAMIC_DRAW`.
5. The buffer is bound to the global binding point 0 using `gl.bindBufferBase`.

### Frame Update
1. The `update` method is called exactly once per frame, receiving `viewMatrix` and `projectionMatrix`.
2. The `viewMatrix` is copied into the first 16 floats of `this.data`.
3. The `projectionMatrix` is copied into the second 16 floats (offset 16) of `this.data`.
4. The buffer is bound, and `gl.bufferSubData` pushes the updated `this.data` array to the GPU.
5. The buffer is unbound.

## Changing it
### Changing the Matrix Count
1. Modify the size of `this.data` in the constructor from 32 to the required size (e.g., $N \times 16$).
2. Update the `data` initialization in the constructor.
3. Adjust the offsets within the `update` method to correctly place each matrix in the new buffer size.

## Contracts & pitfalls
- The `update` method must be called EXACTLY ONCE per frame in the main render loop.
- The buffer is permanently bound to `BINDING_POINT` (0), meaning all shaders must expect camera data at this location.
- The data structure assumes two `mat4`s, requiring 32 floats; changing this requires updating the buffer size and offsets.

## Configuration
No configuration.
