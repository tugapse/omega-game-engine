# Prefab Index (`src/prefab/index.ts`)

This file serves as a barrel export, aggregating exports from the `./prefab` and `./prefab-overrides` modules.

## Look here to
- Access the primary prefab definitions from the main prefab module.
- Include the prefab override definitions in the public API surface.
- See what components are exposed when importing from the root prefab directory.

## Not here
- The specific implementation details of the base prefab logic (see [prefab](/prefab/prefab.md)).
- The specific implementation details of the override logic (see [prefab-overrides](/prefab/prefab-overrides.md)).

## How it works
### Aggregating Exports
1. The module uses `export * from './prefab'` to expose all symbols from the `./prefab` module.
2. It then uses `export * from './prefab-overrides'` to expose all symbols from the `./prefab-overrides` module.

## Changing it
### Exposing a new prefab module
1. Create the new prefab module file (e.g., `./new-prefab`).
2. Add `export * from './new-prefab'` to `src/prefab/index.ts`.

## Contracts & pitfalls
- This file acts purely as an aggregation point; it contains no runtime logic or state.
- Changes must be mirrored in the underlying modules (`./prefab` or `./prefab-overrides`) if the exported symbols are to be modified.

## Configuration
No configuration.
