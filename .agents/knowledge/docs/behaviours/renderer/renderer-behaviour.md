# RendererBehaviour (`src/behaviours/renderer/renderer-behaviour.ts`)

This file defines the base class for all renderer behaviours, managing the core WebGL state, shader interaction, and drawing logic for meshes onto a canvas or off-screen texture.

## Look here to
- How to configure WebGL state like depth testing, blending, or face culling for rendering.
- How to set up and manage off-screen rendering targets using `setRenderTarget` and `clearRenderTarget`.
- What parameters control the geometry being drawn, such as `drawPrimitiveType` or `mesh`.
- How to serialize or deserialize the renderer's state, including its associated shader and mesh.
- How to draw single points or lines using the renderer's context.

## Not here
- The definition of the `Mesh` object itself: see [core/mesh.md](/core/mesh.md).
- The specific implementation of shader loading and uniform setting: see [shaders/shader.md](/shaders/shader.md).
- The definition of camera matrices used in rendering: see [entities/camera.md](/entities/camera.md) (implied by `Camera.mainCamera`).
- The logic for instancing or alpha cutout rendering: check the `instancing` and `alphaCut` getters.

## How it works
### Initializing the Renderer
1. An instance is created via `RendererBehaviour.instanciate(gl)` passing a `WebGL2RenderingContext`.
2. `initialize()` is called, which first calls `setGlSettings()` to configure WebGL states based on public properties.
3. `initializeShader()` is called to initialize the shader and create necessary buffers if the mesh does not share buffers.

### Rendering a Mesh
1. The `draw()` method is called, which first checks for the presence of `mesh` and `shader`.
2. `shader.use()` is called, followed by `shader.bindBuffers()`.
3. `issueDraw()` is called, which executes `this._gl.drawElements` using `this.drawPrimitiveType`, `this.indexCount`, and the shader's index type.
4. `shader.release()` is called to clean up the shader state.

### Setting Up an Off-Screen Pass
1. `startPass()` calls `setRenderTarget(texture, width, height)` to create or bind the necessary FBO and depth renderbuffer.
2. `setRenderTarget` configures the FBO to attach the provided `texture` and sets up the depth buffer storage.
3. `startPass` then clears the color and depth buffers on the newly bound render target.
4. `endPass()` calls `clearRenderTarget()` to unbind the FBO and restore the main canvas viewport.

### Drawing a Single Point
1. `drawPoint()` checks for initialization readiness.
2. `this.drawPrimitiveType` is set to `GLPrimitiveType.POINTS`.
3. `setShaderVariables()` is called to update matrices and time.
4. The point's data is uploaded to the position vertex buffer using `_gl.bufferData`.
5. The attribute is enabled and pointed, and `_gl.drawArrays(this._gl.POINTS, 0, 1)` is executed.

## Changing it
### Modifying Default WebGL State
1. Change the boolean properties (`enableCullFace`, `enableDephTest`, `enableBlend`, `writeToDephBuffer`) to alter default state behavior.
2. Change the `cullFace` or `dephMode` properties to select different GL enums.
3. The `setGlSettings()` method automatically applies these changes during `initialize()`.

### Changing the Render Target Behavior
1. To change how the render target is cleared, modify the `clearColor` default in `startPass()`.
2. To alter the viewport size used when returning to the main canvas, modify the hardcoded values in `clearRenderTarget()` or ensure `CanvasViewport` is updated correctly.

### Customizing Mesh Drawing
1. To change the geometry type drawn, modify the `drawPrimitiveType` property (e.g., from `GLPrimitiveType.LINES` to `GLPrimitiveType.TRIANGLES`).
2. To change the number of elements drawn, modify the `indexCount` getter logic, potentially by checking `this.mesh?.meshData?.indexCount`.

## Contracts & pitfalls
- The `mesh` property must be populated before `draw()` is called for geometry rendering to occur.
- `setShaderVariables()` relies on `Camera.mainCamera` being available and correctly configured for matrix calculations.
- `setRenderTarget` assumes the provided `texture` is valid for attachment; failure results in a console error regarding framebuffer status.
- `drawPoint` and `drawLine` require the shader to be initialized and the position buffer to exist on the shader.
- `_time` accumulates elapsed time via `update(elapsed)`, so external time synchronization must be handled correctly.

## Configuration
No configuration.
