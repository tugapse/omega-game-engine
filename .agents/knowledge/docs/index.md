# Omega Engine Entry Point (`src/index.ts`)

This file acts as the central aggregation point, re-exporting all core modules, components, and utilities of the Omega Engine from a single location.

## Look here to
- find the primary entry point for accessing any core engine component
- see which sub-modules are exposed by the Omega Engine
- determine the complete set of available engine features to import

## Not here
- detailed implementation logic for any specific module (e.g., physics, audio)
- configuration settings for the engine (see relevant module documentation)

## How it works
### Aggregating Exports
1. The file executes a series of `export * from './[module]'` statements.
2. Each statement imports all public members from the specified sibling module (e.g., `./audio`, `./core`, `./engine`) and makes them available under the current scope.

## Changing it
### Adding a new core module
1. Create the new module file (e.g., `src/new_module.ts`).
2. Add `export * from './new_module'` to `src/index.ts`.

## Contracts & pitfalls
- This file relies entirely on the exported symbols of all imported modules being stable for consumers.
- Changes to the internal structure of any module will require updating this export list if the symbol needs to be exposed.

## Configuration
No configuration.
