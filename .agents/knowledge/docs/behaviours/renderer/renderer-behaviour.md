# RendererBehaviour (`behaviours/renderer/renderer-behaviour.ts`)

This file defines the base class for all renderer behaviours, managing the core WebGL drawing pipeline, state configuration, and mesh rendering logic for entities.

## Look here to
- How to configure rendering properties like `renderLayer`, `enableBlend`, or `cullFace` for a mesh.
- Where to modify the WebGL state setup (`setGlSettings`) based on rendering flags.
- How to implement custom drawing logic for points or lines using `drawPoint` or `drawLine`.
- How to manage the lifecycle of the rendering state when saving or loading an entity (`toJsonObject`/`fromJson`).
- How to set up off-screen rendering targets using `setRenderTarget` and `startPass`.

## Not here
- The definition of the mesh geometry itself: managed by [core/mesh.md].
- The logic for acquiring or managing material assets: handled by [materials/material-assets.ts].
- The definition of shader uniforms and attributes: found in [enums/shader-uniforms.enum.md].
- The core entity transformation logic: managed by the parent `EntityBehaviour`.

## How it works
### Initialization Flow
1. `RendererBehaviour.instanciate(gl)` creates the instance, setting the WebGL context (`_gl`).
2. `initialize()` calls `setGlSettings()`, `syncAlphaCut()`, and `initializeShader()` to set up WebGL states and buffers.
3. `setGlSettings()` configures WebGL state based on properties like `enableDephTest`, `enableBlend`, and `enableCullFace`.
4. `initializeShader()` creates necessary buffers if the mesh does not share them.

### Rendering Pass Flow (Off-screen)
1. `startPass(texture, width, height, clearColor)` calls `setRenderTarget()`.
2. `setRenderTarget()` creates/binds the `_framebuffer` and `_depthRenderbuffer`, attaching the target texture and setting the viewport.
3. The rendering logic (e.g., `draw()`) executes drawing commands to the bound framebuffer.
4. `endPass()` calls `clearRenderTarget()`, unbinding the framebuffer and restoring the main canvas viewport.

### Mesh Drawing Flow
1. `draw()` is called, first checking for `mesh` and `shader`.
2. `shader.use()` is called, followed by binding the vertex array (`this.instancing?.buffer`).
3. `issueDraw()` executes `this._gl.drawElements` using the configured `drawPrimitiveType` and `indexCount`.
4. The shader is unbound and released.

## Changing it
### Modifying rendering flags (e.g., enabling/disabling depth testing)
1. Change the boolean property (e.g., `this.enableDephTest = false`).
2. The change will be reflected automatically on the next draw cycle because `setGlSettings()` is called within `setShaderVariables()`.
3. If you need to force an immediate update, call `setShaderVariables()` manually.

### Implementing a custom draw primitive (e.g., drawing a custom shape)
1. Override `draw()` or use `drawPoint`/`drawLine` if the shape is simple.
2. If drawing a complex mesh, ensure `this.mesh` is set and that `this.drawPrimitiveType` is correctly set before calling `draw()`.
3. If the mesh data is not shared, ensure `initializeShader()` has run to create buffers.

## Contracts & pitfalls
- The `materialHandle` must be explicitly released via `this.materialHandle?.release()` in `destroy()` to prevent resource leaks.
- When deserializing (`fromJson`), if `material.assetUri` exists, the scene relies on the asynchronous `useMaterialAsset` call to load the correct shader, falling back to the scene's copy if loading fails.
- `setCameraMatrices()` relies on `Camera.mainCamera` being available and updated before calling.
- `worldBounds()` assumes the parent entity has a valid transform if it returns `true`.
- `drawPoint` and `drawLine` require the shader to be fully initialized and bound; otherwise, they warn and exit.

## Configuration
No configuration.
