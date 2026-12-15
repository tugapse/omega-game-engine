# GeometryPass (`src/core/render/pass/geometry.ts`)

This class implements the core rendering logic for drawing scene entities in a specific order: opaque, then skybox, then transparent.

## Look here to
- How to change the rendering order (opaque, skybox, transparent)
- Where to update the camera matrices used during rendering
- How to re-initialize the pass if the WebGL2RenderingContext changes
- How to serialize or deserialize the `GeometryPass` instance

## Not here
- Entity drawing logic: Handled by the individual `entity.draw()` calls on entities within the scene.
- Scene structure: Defined in `../../../entities` ([entities](/src/entities.md)).
- Frame data structure: Defined in the context passed to `execute`, which includes `frame.opaque`, `frame.skybox`, and `frame.transparent`.

## How it works
### Executing the geometry pass
1. The `execute` method is called, requiring a `RenderContext` (`ctx`).
2. If `ctx` is null, the method returns immediately.
3. `this.ubo.update` is called, passing `frame.camera.viewMatrix` and `frame.camera.projectionMatrix` from the context.
4. Entities in `frame.opaque` are iterated over, and `entity.draw()` is called for each.
5. Entities in `frame.skybox` are iterated over, and `entity.draw()` is called for each.
6. Entities in `frame.transparent` are iterated over, and `entity.draw()` is called for each.

### Setting the WebGL context
1. The `setGl` method is called with a new `WebGL2RenderingContext`.
2. `this.gl` is updated to the new context.
3. A new `CameraUBO` instance is created using the provided `gl` context to ensure the UBO is correctly initialized for the new context.

## Changing it
### Modifying rendering order
1. Modify the sequence of calls within `execute`: change the order of the three `for...of` loops iterating over `frame.opaque`, `frame.skybox`, and `frame.transparent`.
2. Ensure that the `FrameData` structure (which feeds into `ctx`) maintains the required sorting for the new order if sorting logic is external.

### Changing camera matrix updates
1. Modify the arguments passed to `this.ubo.update` within `execute` to use different matrix properties from the `RenderContext`.

## Contracts & pitfalls
- The `execute` method relies on `ctx` being present; calling it without a context results in no action.
- The rendering order (opaque $\rightarrow$ skybox $\rightarrow$ transparent) is strictly enforced by the loop sequence in `execute`.
- The `CameraUBO` must be correctly initialized via the constructor or `setGl` before `execute` is called, as it depends on the `gl` context.
- The `frame` object within `RenderContext` must contain correctly sorted arrays for `opaque`, `skybox`, and `transparent`.

## Configuration
No configuration.
