# GeometryPass (`core/render/pass/geometry.ts`)

This class implements the IRenderPass responsible for drawing all entities in the scene—opaque, skybox, and transparent—to the bound rendering target.

## Look here to
- How to change the rendering order (opaque, skybox, transparent) in `GeometryPass`?
- Where is the `CameraUBO` initialized and updated for rendering?
- How to hook into the rendering pipeline to modify the drawing sequence?
- What happens if `RenderContext` is not provided to `execute`?

## Not here
- Entity drawing logic: Handled by individual `entity.draw()` calls on entities within the `Scene` structure.
- Camera matrix setup: Handled by `this.ubo.update()` using matrices from the `RenderContext`.
- Serialization/Deserialization: Handled by the `JsonSerializable` base class methods.

## How it works
### Executing the Geometry Pass
1. The `execute` method is called, requiring a `RenderContext` (`ctx`). If `ctx` is missing, the method returns immediately.
2. `this.ubo.update()` is called, passing the view and projection matrices from `ctx.frame.camera`.
3. Entities in `ctx.frame.opaque` are iterated over, and each calls `entity.draw()`.
4. Entities in `ctx.frame.skybox` are iterated over, and each calls `entity.draw()`.
5. Entities in `ctx.frame.transparent` are iterated over, and each calls `entity.draw()`.

## Changing it
### Modifying the Rendering Order
1. Change the order of the three `for...of` loops within `execute` to alter the drawing sequence (e.g., transparent before opaque).
2. Ensure that the `FrameData` provided in the `RenderContext` maintains the expected sorting for the new order.

## Contracts & pitfalls
- The `execute` method relies on `ctx` being present; calling it without a `RenderContext` results in no rendering.
- The drawing order (opaque $\to$ skybox $\to$ transparent) is strictly defined by the loop sequence in `execute`.
- The `CameraUBO` must be correctly initialized via the constructor or `setGl` before `execute` is called.

## Configuration
No configuration.
