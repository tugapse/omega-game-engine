# Render Core Components (`core/render/index.ts`)

This file acts as an export barrel, aggregating all core rendering components and interfaces from the `core/render` directory for unified access.

## Look here to
- access the primary rendering pipeline logic
- find definitions for rendering targets and frame data structures
- locate specific rendering passes or post-effect implementations
- import the `fullscreen-program` utility
- find the interface definitions for rendering passes

## Not here
- the specific implementation details of the rendering engine itself ([engine.md](/engine.md)).
- the logic for how a specific rendering pass executes (see individual pass files).

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./engine-quality`, `./render-pipeline`, `./render-pass.interface`, `./pass`, `./render-target`, `./fullscreen-program`, `./frame-data`, `./post-effect`, `./lights-ubo`, `./shadows`, and `./instancing`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
