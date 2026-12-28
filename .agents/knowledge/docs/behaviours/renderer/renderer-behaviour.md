# RendererBehaviour (`src/behaviours/renderer/renderer-behaviour.ts`)

This class is the base implementation for rendering entities, managing WebGL state, shaders, and the drawing of meshes to the canvas or off-screen targets.

## Look here to
- How to change the default WebGL rendering states (depth testing, blending, culling) for a renderer.
- Where to modify the properties exposed in the editor inspector for rendering control.
- How to implement custom drawing logic for points or lines using the current shader.
- How to set up rendering to a specific off-screen texture using `setRenderTarget`.
- How to load and use a specific material asset (`.mat`) to drive the renderer's shader.
- Where to override the rendering order or define shadow-only rendering behavior.

## Not here
- The definition of the `Mesh` data structure itself: see [core/mesh.md](/core/mesh.md).
- The logic for loading raw resource files: see [core/resources/resources.md](/core/resources/resources.md).
- The definition of the camera matrices: see [entities/camera.md](/entities/camera.md) (inferred from usage).
- The full implementation of the `Shader` class: see [shaders/shader.md](/shaders/shader.md).

## How it works
### Initialization Flow
1. `instanciate(gl)` creates a new `RendererBehaviour` instance, initializing the base `Mesh`.
2. `initialize()` calls `setGlSettings()`, `syncAlphaCut()`, and `initializeShader()` to prepare the renderer.
3. `setGlSettings()` configures WebGL states (DEPTH_TEST, BLEND, CULL_FACE) based on instance properties.
4. `initializeShader()` creates necessary buffers if the mesh does not share them.

### Rendering Pass Flow
1. To render to a texture, call `startPass(texture, width, height, clearColor)`, which calls `setRenderTarget()`.
2. `setRenderTarget()` creates/reuses the FBO (`_framebuffer`) and depth buffer (`_depthRenderbuffer`), attaching the target texture and setting the viewport.
3. The rendering logic calls `draw()`, which uses the current `shader` to bind vertex arrays, calls `issueDraw()` (which executes `gl.drawElements`), and unbinds.
4. To return to the main canvas, call `endPass()`, which calls `clearRenderTarget()`.

### Material Loading Flow
1. Call `useMaterialAsset(uri, settings)` to acquire a material handle from `Resources`.
2. `MaterialAssets.shaderFor()` creates the appropriate `Shader` using the material.
3. `useShader(shader)` sets the shader, potentially releasing the old material handle if the material changes.
4. The material handle is stored in `materialHandle` for subsequent draws.

## Changing it
### Changing Default Rendering States
1. Modify the properties `enableBlend`, `enableCullFace`, `enableDephTest`, `cullFace`, `dephMode`, etc., on the instance.
2. These changes are reflected automatically on the next call to `setGlSettings()` (which runs during `initialize()` or `setShaderVariables()`).

### Implementing Custom Drawing Primitives (Points/Lines)
1. Implement the desired logic within `drawPoint(point, pointSize, shader)` or `drawLine(start, end)`.
2. Ensure the `drawPrimitiveType` is set correctly (`GLPrimitiveType.POINTS` or `GLPrimitiveType.LINES`).
3. The methods rely on the `shader` being set and initialized; ensure `setShaderVariables()` has run.

### Customizing Serialization/Deserialization
1. To save a new renderer property, add it to `RendererBehaviour.DRAW_SETTINGS`.
2. Update `drawSettingsOf()` to include the new property.
3. Update `readDrawSettings()` to correctly assign the property from `jsonObject`.

## Contracts & pitfalls
- `mesh` must be set before `draw()` is called, otherwise rendering will silently fail.
- `shader` must be set via `useMaterialAsset()` before `draw()` is called.
- `setRenderTarget` requires a valid `WebGL2RenderingContext` (`_gl`) to be set on the instance first.
- `drawPoint` and `drawLine` require the shader to have buffers initialized (`shader.buffers.position`).
- `drawMatrix` relies on `this.parent.transform.modelMatrix` being correctly updated by the entity system.
- `materialHandle` must be explicitly released via `release()` when the renderer is destroyed or when switching materials to prevent resource leaks.

## Configuration
No configuration.
