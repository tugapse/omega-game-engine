# Core module exports (`core/index.ts`)

This file aggregates and re-exports essential components from the Omega Engine's core directories, providing a single entry point for accessing fundamental engine features.

## Look here to
- Access the primary entry points for engine features like rendering or scene management.
- Find the exported types and classes related to `Transform` or `Vector`.
- Locate the centralized resource handling mechanisms (`ResourceCache`, `ResourceManager`).
- Determine the available core primitives like `BoundingBox` or `Color`.

## Not here
- The specific implementation details of resource loading are in `core/resources/resource-loader.md`.
- The overall engine orchestration logic is in `engine.md`.
- Specific UI or application-level logic resides outside the core exports.

## How it works
### Exporting Core Components
1. The file performs a series of `export * from './...'` statements.
2. Each statement pulls all public symbols (classes, functions, types) from the specified submodule into the current module's export namespace.
3. This results in a flat export structure where consumers can import directly from `core/index.ts` to access components from subdirectories like `./resources/`.

## Changing it
### Adding a new core engine feature
1. Create the new feature module (e.g., `core/new-feature.ts`).
2. Add `export * from './new-feature';` to `core/index.ts`.
3. Update any consuming modules that rely on the new feature to import from `core/index.ts`.

## Contracts & pitfalls
- This file acts purely as a re-export mechanism; it introduces no new runtime logic or contracts itself.
- Changes to the internal structure of any exported submodule (e.g., renaming a class in `./transform`) will break consumers relying on the exported name unless the re-export is updated.

## Configuration
No configuration.
