# Core module exports (`src/core/index.ts`)

This file serves as the primary aggregation point, re-exporting essential classes, functions, and types from various core sub-modules of the Omega Engine.

## Look here to
- Access a specific core component like `Vector` or `Transform` without knowing its exact subdirectory.
- Find the main entry points for resource management, such as `ResourceCache` or `ResourceManager`.
- Determine which core utilities are available globally for use across the engine.
- Locate the primary interfaces for rendering, like `Render` or `CanvasViewport`.

## Not here
- The implementation details of any specific component (e.g., how `BoundingBox` calculates intersections).
- The top-level orchestration of the entire engine lifecycle (see [engine.md](/engine.md)).
- Specific configuration settings for any of the exported modules.

## How it works
Definitions only: no runtime flow. This file acts purely as a barrel file, re-exporting all symbols from the listed sub-modules (`./bounding-box`, `./camera-ubo`, etc.) so they are accessible directly under the `core` namespace.

## Changing it
### Adding a new core utility
1. Create the new utility file (e.g., `src/core/new-utility.ts`).
2. Add `export * from './new-utility';` to `src/core/index.ts`.

## Contracts & pitfalls
- This file relies entirely on the exported symbols from its sub-modules remaining stable.
- Changing the export structure here without updating consumers will break downstream code.

## Configuration
No configuration.
