# RenderPass Interface (`core/render/render-pass.interface.ts`)

This file defines the contracts (`IRenderPass` and `RenderContext`) that all rendering passes must adhere to when executing rendering logic within the system.

## Look here to
- What data is available to a rendering pass during execution?
- How do I implement a new rendering pass?
- Where do I find the required methods for initializing and cleaning up a pass?
- How do I handle viewport resizing for a rendering pass?

## Not here
- The concrete implementation of a rendering pass: defined by classes implementing `IRenderPass`.
- The definition of `Scene` or `FrameData`: these are imported entities.
- The specific logic for drawing solid vs. transparent meshes: this is handled within the pass's `execute` method.

## How it works
### Defining the Execution Context
The `RenderContext` interface defines the environment passed to a rendering pass, providing access to the `WebGL2RenderingContext` (`gl`), current frame data (`frame`), the output buffer (`target`), and optional inputs like the previous render result (`source`) or scene copy data (`sceneCopy`).

### Defining the Pass Lifecycle
An `IRenderPass` dictates a lifecycle: `initialize(gl)` sets up the pass with the GL context; `execute(scene, ctx)` runs the rendering logic using the provided scene and context; `cleanup()` releases resources; `resize(width, height)` handles dimension changes; and `setGl(gl)` allows the GL context to be swapped.

## Changing it
### Implementing a New Rendering Pass
1. Create a class that implements `IRenderPass`.
2. Implement `initialize(gl)` to configure the pass using the provided `WebGL2RenderingContext`.
3. Implement `execute(scene, ctx)` to contain the rendering logic, utilizing the data available in `RenderContext`.
4. Implement `cleanup()` to release any allocated resources.

## Contracts & pitfalls
- Passes must correctly implement all methods defined in `IRenderPass` to be usable by the rendering pipeline.
- The `RenderContext` provides optional fields (`source`, `sceneCopy`, `afterSolid`, `skyLight`, `depth`); relying on their presence without checking can lead to runtime errors.
- The `target` is guaranteed to be bound for scene passes, but this is not guaranteed for all pass types.

## Configuration
No configuration.
