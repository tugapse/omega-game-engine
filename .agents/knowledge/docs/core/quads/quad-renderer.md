# QuadRenderer (`src/core/quads/quad-renderer.ts`)

This file manages the rendering pipeline for batches of quads, handling GPU buffer uploads, shader program selection (world vs. screen space), and applying scene-specific effects like fog.

## Look here to
- determine if this file is needed to draw a batch of quads to the screen or a world scene
- understand how to modify the rendering state (depth testing, blending) when rendering in world space
- find where the GPU buffers and vertex array objects are initialized and managed
- see how the `QuadRenderer` selects the correct shader program based on whether world data is provided
- change the logic for uploading batch data to the GPU buffer
- modify the parameters passed to the shader when rendering with world fog effects

## Not here
- The definition of a quad batch structure: see `QuadBatch` in `./quad-batch`.
- The structure of world data used for fog: see `QuadWorld` interface.
- The specific shader source code: see `shaders/shader-sources.md`.
- The texture atlas used for glyphs: see `text/glyph-atlas.md`.

## How it works
### Rendering a batch in screen space
1. `QuadRenderer.draw` is called with a `QuadBatch` and a transformation `matrix`, with `world` set to `null`.
2. `QuadRenderer.program` retrieves or builds the 'screen' shader program.
3. The batch data is uploaded via `this.upload(batch)`.
4. The program is activated, and the transformation matrix and texture uniforms are set.
5. Depth testing is disabled, blending is enabled, and the draw calls iterate over `batch.runs`, binding textures and executing `gl.drawArraysInstanced`.
6. Cleanup restores the global WebGL state.

### Rendering a batch in world space
1. `QuadRenderer.draw` is called with a `QuadBatch`, `matrix`, and a `QuadWorld` object.
2. `QuadRenderer.program` retrieves or builds the 'world' shader program.
3. The batch data is uploaded via `this.upload(batch)`.
4. The program is activated, and the matrix/atlas uniforms are set.
5. `QuadRenderer.setWorld` is called to upload world-specific uniforms (model matrix, eye position, fog parameters).
6. Depth testing is enabled with `gl.depthFunc(gl.LEQUAL)`, and blending is enabled.
7. The draw calls iterate over `batch.runs`, binding textures and executing `gl.drawArraysInstanced`.
8. Cleanup restores the global WebGL state.

### Program Initialization
1. `QuadRenderer.program` checks if a program exists for the given `WebGL2RenderingContext` and world flag.
2. If not, it constructs the shader source by wrapping `EMBEDDED_SHADERS[uri]` using `withIncludes` and conditionally prepending `#define WORLD` if `world` is true.
3. `FullscreenProgram.link` compiles and links the vertex and fragment shaders.
4. A `QuadProgram` object is created, caching uniform locations for fast access.

## Changing it
### Adjusting the rendering state for world rendering
1. Modify the logic within `QuadRenderer.draw` where `world` is true to change the depth function (`gl.depthFunc(gl.LEQUAL)`).
2. Ensure that `gl.depthMask(false)` and `gl.enable(gl.DEPTH_TEST)` are correctly paired with the draw loop.

### Modifying world fog parameters passed to shaders
1. Update the logic inside `QuadRenderer.setWorld` to change which properties from `QuadWorld` or `FogSkies` are passed as uniforms (e.g., changing `u_FogDensity`).
2. If new fog properties are needed, update the corresponding shader source in `shaders/shader-sources.ts` and ensure the `QuadProgram` is rebuilt.

### Changing how batch data is uploaded
1. Modify the `upload` method to change the buffer binding or data transfer mechanism (e.g., changing `gl.DYNAMIC_DRAW` to another usage hint).
2. If the structure of `QuadBatch` changes, update the calculation of `BYTES` and `ATTRIBUTES` at the top of the file.

## Contracts & pitfalls
- The `QuadRenderer` maintains a static cache (`QuadRenderer.programs`) keyed by `WebGL2RenderingContext` to ensure shaders are only compiled once per context.
- The `draw` method relies on `batch.version` to prevent redundant buffer uploads; if this versioning mechanism is broken, rendering will use stale data.
- World rendering relies on `FogSkies.of(fog!)` successfully creating a sky object if `fog` is present and enabled.
- The draw loop assumes that `run.first` and `run.count` are valid indices for the data uploaded in `upload`.

## Configuration
No configuration.
