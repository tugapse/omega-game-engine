# Index (`src/index.ts`)

This file serves as the primary barrel export, aggregating and exposing all major modules and components of the repository for external use.

## Look here to
- find the entry point for all major system components
- see which sub-modules are available for import
- understand the high-level structure of the codebase

## Not here
- specific implementation details of any module (e.g., how `engine.ts` runs) ([engine.md](/engine.md))
- definitions of individual classes or functions

## How it works
Definitions only: no runtime flow. This file exports all contents from the following modules: `./audio`, `./behaviours`, `./core`, `./entities`, `./enums`, `./interfaces`, `./managers`, `./materials`, `./parsers`, `./primitives`, `./shaders`, `./textures`, `./engine`, `./animation`, `./model`, `./prefab`, `./physics`, `./terrain`.

## Changing it
### Adding a new module export
1. Create the new module file (e.g., `src/new_module.ts`).
2. Add `export * from './new_module'` to `src/index.ts`.
3. Update any consuming files that rely on the new module's public API.

## Contracts & pitfalls
- This file acts purely as a namespace aggregator; changes to underlying modules must be reflected here if they change the public API surface.

## Configuration
No configuration.
