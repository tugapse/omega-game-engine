# RendererBehaviour (`src/behaviours/renderer/renderer-behaviour.ts`)

This file defines the base class for all rendering behaviors, managing WebGL state, shaders, and the drawing of meshes to a canvas or off-screen texture.

## Look here to
- How to change the default rendering primitive type (e.g., from lines to triangles).
- Where to configure depth testing, face culling, or blending modes for rendering.
- How to implement custom drawing methods like `drawPoint` or `drawLine`.
- How to set up an off-screen render target using `setRenderTarget`.
- Where to hook into the rendering cycle before the main geometry pass (`beforeRender`).
- How to serialize or deserialize the renderer's state for saving/loading.

## Not here
- The definition of the `Mesh` data structure itself ([core/mesh.md]).
- The logic for creating or managing the `Shader` program ([shaders/shader.md]).
- The specific implementation of matrix math operations (e.g., `mat4.multiply`) ([gl-matrix]).
- The logic for instanced rendering setup ([core/object-instanciator.ts]).

## How it works
### Initialization Flow
1. Call `instanciate(gl)` to create the instance, passing the `WebGL2RenderingContext`.
2. Call `initialize()` which first calls `setGlSettings()` to configure WebGL states (depth, blend, cull face).
3. `initializeShader()` creates necessary WebGL buffers for the shader.
4. `update(elapsed)` increments the internal `_time` counter.

### Rendering Pass Flow (Off-Screen)
1. Call `startPass(texture, width, height, clearColor)`: This calls `setRenderTarget`, which creates/binds the `_framebuffer` and `_depthRenderbuffer`, attaches the target texture, and sets the viewport. It then clears the color and depth buffers.
2. Draw operations occur (e.g., `draw()`).
3. Call `endPass()`: This calls `clearRenderTarget`, unbinding the framebuffer and restoring the main canvas viewport.

### Mesh Drawing Flow
1. Call `draw()`: Checks for `mesh` and `shader` existence. It calls `shader.use()`, binds buffers, calls `issueDraw()`, and releases the shader.
2. `issueDraw()`: Executes `this._gl.drawElements` using the configured `drawPrimitiveType` and `indexCount`.
3. `setShaderVariables()`: Called before drawing, this sets GL settings, calculates and sets camera matrices (`setCameraMatrices`), calculates and sets world matrices (`setModelWorldMatrices`), and uploads time/resolution uniforms.

## Changing it
### Modifying Default Culling Behavior
1. Change the `enableCullFace` boolean property to control if culling is active.
2. Change the `cullFace` property to select the specific culling mode (e.g., `CullFace.FRONT`).
3. Ensure `setGlSettings()` is called during initialization or state changes to apply the new setting.

### Changing Render Target Dimensions
1. Modify the `width` and `height` arguments passed to `setRenderTarget`.
2. If the target texture size changes, the underlying `_depthRenderbuffer` must be recreated/resized within `setRenderTarget` to match the new dimensions.

### Implementing Custom Geometry Drawing
1. Use `drawPoint(point, pointSize, shader)` or `drawLine(start, end)` for single-element drawing.
2. For custom mesh drawing, ensure `mesh` is populated and `draw()` is called, or implement custom logic within `draw()` that bypasses the standard mesh drawing path.

## Contracts & pitfalls
- The `mesh` property must be set before `draw()` is called, otherwise rendering is skipped.
- `setRenderTarget` must be called before any drawing occurs to an off-screen buffer; subsequent draws rely on the established FBO.
- `clearRenderTarget` must be called after drawing to an off-screen buffer to return rendering to the main canvas.
- `_worldMatrixUniformLocation` and `_worldInverseTransposeMatrixUniformLocation` must be populated via shader setup before `setModelWorldMatrices` is called.
- The `indexCount` relies on `this.mesh?.meshData?.indices?.length`, so if `meshData` is incomplete, `indexCount` defaults to 0.

## Configuration
No configuration.
