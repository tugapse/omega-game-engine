# CubeReader (`src/reflections/cube-reader.ts`)

This class manages asynchronous reading of cubemap faces from the GPU using WebGL2, allowing the application to request data without blocking the rendering pipeline.

## Look here to
- How do I request cubemap texels asynchronously without blocking the main thread?
- What is the difference between `ask()` and `now()` for reading cubemap data?
- How do I clean up the GPU resources (buffers and fences) held by `CubeReader`?
- Where is the logic for converting raw pixel data to linear float arrays?

## Not here
- The definition of a cubemap face or its size: provided by `CubeTarget` and `FACE_COUNT` from `./cube-views`.
- The specific GPU context used: provided via the `WebGL2RenderingContext` passed in the constructor.

## How it works
### Asynchronous Read Flow (`ask` $\rightarrow$ `take`)
1. `ask(from, level)` sets the internal state (`this.side`, `this.hdr`) and allocates/binds a `WebGLBuffer` for pixel packing.
2. It executes `gl.readPixels` for all faces, writing data into the bound pixel pack buffer.
3. It creates a `WebGLSync` fence using `gl.fenceSync` to signal when the GPU commands are complete.
4. `take()` checks the fence status using `gl.getSyncParameter`. If signaled, it reads the data from the buffer using `gl.getBufferSubData` and returns the processed texels.

### Synchronous Read Flow (`now`)
1. `now(from, level)` iterates through all faces (0 to `FACE_COUNT - 1`).
2. For each face, it calls `from.bindFace` and reads the pixels directly using `gl.readPixels` into a newly created `Float32Array` for that face.
3. The resulting texels are converted to linear format using `CubeReader.linear` and returned as an array of arrays.

## Changing it
### Modifying the asynchronous read mechanism
1. Adjust the buffer creation or binding logic within `ask()` if the target buffer type needs to change.
2. Update the fence checking logic in `take()` if a different synchronization primitive is required.
3. Ensure `dispose()` is called when the reader instance is no longer needed to prevent resource leaks.

## Contracts & pitfalls
- `ask()` initiates an asynchronous read; subsequent calls to `ask()` overwrite the previous request, meaning only the latest request is valid for `take()`.
- `take()` returns `null` if the GPU fence has not signaled, indicating the data is still in transit.
- The `dispose()` method must be called to release the `WebGLBuffer` and `WebGLSync` resources.
- Data conversion relies on `CubeReader.linear`: if `this.hdr` is true, input is `Float32Array`; otherwise, it is assumed to be `Uint8Array` and converted by dividing by 255.

## Configuration
No configuration.
