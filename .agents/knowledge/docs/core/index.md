# Core module exports (`src/core/index.ts`)

This file aggregates and re-exports essential components from the Omega Engine's core directories, providing a single entry point for accessing fundamental engine features.

## Look here to
- Access the primary entry points for engine features like rendering or scene management.
- Find the canonical location for core data structures such as `Vector`, `Transform`, or `BoundingBox`.
- Determine which modules handle resource loading and caching (`ResourceLoader`, `ResourceCache`).
- Locate the core event handling mechanism (`EventEmitter`, `Signal`).

## Not here
- The implementation details of any specific feature; this file only re-exports them.
- The top-level engine initialization logic, which resides in `engine.ts` ([engine.md](/engine.md)).
- Specific configuration settings for any of the exported modules.

## How it works
Definitions only: no runtime flow. This file acts purely as a barrel file, re-exporting all symbols from the listed submodules to create a unified API surface.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- Changing this file alters the public API surface of the entire core module.
- Consumers relying on specific subpaths (e.g., `import { Vector } from './vector'`) must be updated if the re-export path changes.

## Configuration
No configuration.
