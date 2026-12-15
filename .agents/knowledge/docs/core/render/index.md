# Core/render/index.ts

This file acts as the main export barrel for the core rendering system, aggregating and re-exporting modules for render pipelines, passes, targets, and related rendering structures.

## Look here to
- Access the unified API entry point for rendering components like render pipelines or post-effects.
- Find the definitions for `render-pipeline` or `render-target`.
- Determine which specific rendering modules are available for use in the engine.

## Not here
- The implementation details of a specific render pass, which is found in [core/render/pass.md](/core/render/pass.md).
- The definition of the rendering engine itself, which is in [engine.md](/engine.md).

## How it works
Definitions only: no runtime flow. This file aggregates exports from several submodules, making them available under the same namespace.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
