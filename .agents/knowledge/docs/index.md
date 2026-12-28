# Omega Engine Export Hub (`src/index.ts`)

This file acts as the central aggregation point, re-exporting all core modules, components, and utilities from the Omega Engine structure into a single entry point.

## Look here to
- Find the primary entry point for all Omega Engine components.
- See which major subsystems (e.g., physics, audio, UI) are available for export.
- Determine the complete set of available modules to import into consumer code.

## Not here
- Detailed implementation logic for any specific module (e.g., how `physics` operates).
- Configuration settings for the engine; these are controlled by the individual modules.
- The specific runtime behavior of the `engine` itself, which is detailed in [engine.md](/src/engine.ts.md).

## How it works
### Exporting Modules
1. The file executes a series of `export * from './[module]'` statements.
2. Each statement imports all public symbols from the corresponding internal module (e.g., `./audio`, `./physics`) and makes them available under the root namespace of the consuming file.
3. This process is repeated for all listed subdirectories/modules until all components are exposed.

## Changing it
### Adding a new core module
1. Create the new module file (e.g., `./new-feature.ts`).
2. Add `export * from './new-feature'` to `src/index.ts`.
3. Ensure the new module adheres to the expected interface contracts defined elsewhere in the engine.

## Contracts & pitfalls
- This file itself contains no runtime logic; it is purely a static re-export map.
- Consumers must rely on the contracts defined within the individual exported modules (e.g., `physics`, `ui`).

## Configuration
No configuration.
