# GeometryPass (`src/core/render/pass/geometry.ts`)

This class implements the core rendering logic for drawing scene entities in three distinct phases: opaque, skybox, and transparent geometry.

## Look here to
- How to modify the drawing order for opaque, skybox, or transparent entities.
- Where to update the camera matrices used during the geometry rendering pass.
- How to handle the scene copy mechanism during transparent entity rendering.
- What to do if the `RenderContext` is missing during `execute`.

## Not here
- The definition of `CameraUBO`: See [../../camera-ubo.md](/src/core/render/pass/camera-ubo.md).
- The definition of `Scene` entities: See [../../../entities.md](/src/core/entities.md).
- The implementation details of `RendererBehaviour`: See [behaviours/renderer/renderer-behaviour.md](/src/behaviours/renderer/renderer-behaviour.md).

## How it works
### Executing Geometry Rendering Pass
1. The `execute` method is called, requiring a `RenderContext` (`ctx`).
2. `this.ubo.update` is called using `frame.camera.viewMatrix` and `frame.camera.projectionMatrix`.
3. Entities in `frame.opaque` are iterated and `entity.draw()` is called for each.
4. Entities in `frame.skybox` are iterated and `entity.draw()` is called for each.
5. `ctx.afterSolid?.()` is executed.
6. Entities in `frame.transparent` are iterated:
    a. If the entity's `RendererBehaviour` has `renderLayer === RenderLayer.OPAQUE`, `renderer.drawOverlay()` is called, and the loop continues.
    b. If `copied` is false and the renderer has `readsScene`, `ctx.sceneCopy?.capture(ctx.target)` is called, and `copied` is set to true.
    c. `entity.draw()` is called for the entity.

## Changing it
### Modifying Transparent Entity Drawing Logic
1. Modify the iteration logic within `execute` for `frame.transparent`.
2. Adjust the condition checking `renderer?.renderLayer === RenderLayer.OPAQUE` to change when an entity is skipped or handled differently.
3. If changing the scene copy behavior, ensure the logic around `copied` flag and `ctx.sceneCopy?.capture` is updated accordingly.

## Contracts & pitfalls
- The `frame` data within `RenderContext` must contain correctly sorted lists for `opaque` (nearest first), `skybox`, and `transparent` (farthest first).
- The `execute` method relies on `ctx` being present; calling it without a context results in an early exit.
- The logic for transparent entities depends on the `RendererBehaviour` having a defined `renderLayer` and potentially `readsScene`.
- The `copied` flag ensures `ctx.sceneCopy?.capture` runs at most once during the transparent pass if the condition is met.

## Configuration
No configuration.
