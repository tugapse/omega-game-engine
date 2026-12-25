# RenderPassInterface (`src/core/render/render-pass.interface.ts`)

This file defines the contracts (`IRenderPass` and `RenderContext`) that any rendering pass must adhere to when executing within the rendering pipeline.

## Look here to
- What data is available to a rendering pass during execution?
- How must a rendering pass be initialized and cleaned up?
- Where do I find the required methods for resizing a rendering pass?
- What are the required inputs for the `execute` method of a rendering pass?

## Not here
- The concrete implementation of a rendering pass: defined by classes implementing `IRenderPass`.
- The definition of `Scene`: provided by [../../entities.md](/src/core/entities.md).
- The definition of `FrameData`, `RenderTarget`, and `SceneCopy`: provided in sibling files.

## How it works
### Rendering Pass Execution Flow
1. A rendering pass must first call `initialize(gl: WebGL2RenderingContext)` to set up its WebGL resources.
2. The pass is configured with a `Scene` and an optional `RenderContext`.
3. The pass executes its logic via `execute(scene: Scene, ctx?: RenderContext)`.
4. If the viewport changes, the pass must respond to `resize(width: number, height: number)`.
5. Upon completion, the pass must call `cleanup()` to release resources.

### Context Data Flow
The `RenderContext` provides the necessary state for execution, including the `gl` context, `frame` data, the primary `target`, and optional inputs like `source` (previous frame result) or `sceneCopy` (for transparency).

## Changing it
### Modifying the execution context data
1. Update the `RenderContext` interface to include new required fields (e.g., a new uniform buffer).
2. Update all consuming rendering pass implementations to handle the new field in their `execute` method.
3. Update any system that constructs `RenderContext` to populate the new field.

### Changing the lifecycle hooks
1. Modify the `IRenderPass` interface to add a new required method (e.g., `preExecute()`).
2. Update all existing rendering pass implementations to implement the new method.
3. Update the pipeline orchestrator (not defined here) to call the new hook at the correct point in the flow.

## Contracts & pitfalls
- Any implementation of `IRenderPass` must correctly implement `initialize`, `execute`, `cleanup`, `resize`, and `setGl`.
- The `RenderContext` contract dictates that `target` is always bound for scene passes, but `source` and `sceneCopy` are optional for full-screen or transparent passes, respectively.
- The `execute` method can be called with an optional `RenderContext`; implementations must handle the case where `ctx` is undefined.

## Configuration
No configuration.
