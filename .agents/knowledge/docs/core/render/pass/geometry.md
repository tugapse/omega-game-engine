# GeometryPass (`src/core/render/pass/geometry.ts`)

This file implements the `IRenderPass` responsible for drawing all scene entities into the target buffer, handling opaque, skybox, and transparent geometry in specific drawing orders.

## Look here to
- How to change the rendering order (opaque, skybox, transparent) in `GeometryPass`?
- Where is the `CameraUBO` updated with view and projection matrices during rendering?
- How to trigger a scene copy when rendering transparent entities?
- What happens when `GeometryPass` is reinitialized with a new `WebGL2RenderingContext`?

## Not here
- The definition of `RendererBehaviour` logic: see [behaviours/renderer/renderer-behaviour.md](/behaviours/renderer/renderer-behaviour.md).
- The structure of the `Scene` entity: see [../entities](/../entities.md).
- The definition of `RenderContext` or `FrameData`: see [../render-pass.interface.md](/../render-pass.interface.md).

## How it works
### Executing Geometry Rendering Pass
1. The `execute` method is called, requiring a `RenderContext` (`ctx`).
2. `this.ubo.update` is called using `frame.camera.viewMatrix` and `frame.camera.projectionMatrix` from the context.
3. Entities in `frame.opaque` are iterated and their `draw()` method is called sequentially.
4. Entities in `frame.skybox` are iterated and their `draw()` method is called sequentially.
5. Entities in `frame.transparent` are iterated:
    a. If `copied` is false AND the entity has a `RendererBehaviour` where `readsScene` is true, `ctx.sceneCopy?.capture(ctx.target)` is executed, and `copied` is set to true.
    b. The entity's `draw()` method is called.

### Setting up the Pass
1. The constructor initializes `this.gl` (the `WebGL2RenderingContext`) and creates a new `CameraUBO`.
2. `setGl` allows replacing the `WebGL2RenderingContext` and re-instantiating the `CameraUBO`.

## Changing it
### Modifying Rendering Order
1. Modify the iteration order within `execute` to change the sequence of drawing opaque, skybox, and transparent entities.
2. Ensure the `FrameData` passed into `ctx` reflects the desired sorting order for the new sequence.

### Altering Scene Copy Trigger
1. Change the condition in the `frame.transparent` loop: modify the check `!copied && entity.getBehaviour(RendererBehaviour)?.readsScene` to control when `ctx.sceneCopy?.capture(ctx.target)` runs.
2. If the capture logic needs to change, ensure the `RenderContext` structure supports the new capture mechanism.

## Contracts & pitfalls
- The `execute` method relies on `frame.opaque`, `frame.skybox`, and `frame.transparent` lists within `RenderContext` being correctly sorted (opaque nearest first, transparent farthest first).
- The scene copy logic in `execute` only runs once per pass if any transparent entity requires it (`!copied`).
- The `CameraUBO` must be correctly initialized with the provided `WebGL2RenderingContext` via the constructor or `setGl`.

## Configuration
No configuration.
