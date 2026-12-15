# RenderPassInterface (`core/render/render-pass.interface.ts`)

This file defines the contracts (`IRenderPass` and `RenderContext`) that any concrete rendering pass must adhere to when interacting with the rendering engine.

## Look here to
- What methods must a custom rendering pass implement to be recognized by the engine?
- How does a rendering pass access the WebGL context, frame data, and output targets?
- Where is the lifecycle hook for resizing a rendering pass defined?
- What data is available to a pass during execution (`execute`)?

## Not here
- The concrete implementation details of a rendering pass (e.g., shaders, draw calls).
- The definition of `Scene` itself, other than its usage in `IRenderPass.execute`.
- The specific logic for `FrameData` or `RenderTarget` manipulation.

## How it works
### Defining the Rendering Context
The `RenderContext` interface bundles necessary runtime data: it provides the `gl` context, the current frame state via `frame: FrameData`, the primary output destination (`target: RenderTarget`), and optionally the input source (`source?: RenderTarget`) for full-screen passes.

### Defining the Rendering Pass Lifecycle
A concrete pass must implement `IRenderPass`, which dictates a lifecycle:
1. `initialize(gl: WebGL2RenderingContext)`: Sets up the pass using the provided GL context.
2. `execute(scene: Scene, ctx?: RenderContext)`: Runs the rendering logic using the scene data and optional context.
3. `cleanup()`: Releases resources held by the pass.
4. `resize(width: number, height: number)`: Handles viewport dimension changes.
5. `setGl(gl: WebGL2RenderingContext)`: Allows the GL context to be swapped or set post-initialization.

## Changing it
### Adding a new required context parameter to execution
1. Modify `IRenderPass.execute` signature to accept the new parameter.
2. Update all concrete implementations of `IRenderPass` to handle the new parameter in their `execute` method.
3. Update any calling code that constructs `RenderContext` to provide the new data.

## Contracts & pitfalls
- Any concrete implementation of `IRenderPass` must correctly implement all methods defined in the interface.
- `IRenderPass.execute` may be called with `ctx` being undefined, meaning the pass must handle rendering without frame/target context if it chooses to.
- The `source` property in `RenderContext` is optional and is intended for passes reading previous results (e.g., post-processing).

## Configuration
No configuration.
