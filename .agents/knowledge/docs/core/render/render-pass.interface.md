# RenderPassInterface (`core/render/render-pass.interface.ts`)

This file defines the contracts (`IRenderPass` and `RenderContext`) that all rendering passes must adhere to when executing within the rendering pipeline.

## Look here to
- What methods must a custom rendering pass implement?
- How does a rendering pass receive the current frame data and GL context?
- Where is the interface for setting up a rendering pass with a WebGL2RenderingContext?
- What is the structure of the data passed into `execute` for a rendering pass?

## Not here
- The concrete implementation details of any specific rendering pass.
- The definition of `Scene` or `FrameData` (see `../../entities` and `./frame-data`).
- The specific logic for binding or drawing to a `RenderTarget` (see `./render-target`).

## How it works
### Defining the Rendering Context
The `RenderContext` interface dictates the inputs available to a rendering pass during execution, including the `WebGL2RenderingContext` (`gl`), the current frame data (`frame`), the drawing destination (`target`), and an optional input source (`source`).

### Defining the Render Pass Contract
The `IRenderPass` interface establishes the lifecycle methods for any rendering pass: `initialize` (setup with GL), `execute` (the main drawing logic), `cleanup` (teardown), `resize` (handling viewport changes), and `setGl` (setting the GL context).

## Changing it
### Modifying the execution context data
Update the `RenderContext` interface to include new data points needed by rendering passes, ensuring any consuming passes are updated to handle the new optional or required fields.
### Altering the rendering pass lifecycle
Modify the `IRenderPass` interface by adding or changing methods like `execute` or `resize` to alter the required interaction points for rendering passes.

## Contracts & pitfalls
- Any implementing class must provide concrete implementations for all methods defined in `IRenderPass`.
- The `execute` method may receive a `RenderContext` which includes an optional `source` target, which must be handled if the pass requires reading previous frame results.
- The `target` within `RenderContext` is assumed to be already bound for scene passes.

## Configuration
No configuration.
