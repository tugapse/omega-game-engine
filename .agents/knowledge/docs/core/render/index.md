# Core/render/index.ts (core/render/index.ts)

This file acts as the primary export barrel for the Omega Engine's core rendering system, aggregating and exposing all related rendering components.

## Look here to
- find the unified entry point for rendering pipelines and passes
- access definitions for render targets and fullscreen programs
- locate structures related to lighting, shadows, and instancing
- see which modules are available under the core rendering API

## Not here
- The specific implementation details of a render pipeline: see [core/render/render-pipeline.md](/core/render/render-pipeline.md)
- The definition of a specific render pass interface: see [core/render/render-pass.interface.md](/core/render/render-pass.interface.md)
- The logic for engine initialization: see [engine.md](/engine.md)

## How it works
Definitions only: no runtime flow. This file aggregates exports from numerous submodules like `render-pipeline`, `render-pass.interface`, `render-target`, and `post-effect` to create a single API surface.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
