# Prefab Index (`src/prefab/index.ts`)

This file acts as an entry point, aggregating and re-exporting all core and override functionality related to prefabs within the engine.

## Look here to
- Access the main prefab functionality exposed by the module.
- Include prefab override logic in the public API.
- Find the canonical location for all prefab-related exports.

## Not here
- The specific implementation details of prefab creation or loading (see [prefab/prefab.md](/prefab/prefab.md)).
- The core engine bootstrapping logic ([engine.md](/engine/engine.md)).

## How it works
### Re-exporting Prefab Core
1. The module executes `export * from './prefab'`, making all public members of the `./prefab` module available at this index.
2. The module executes `export * from './prefab-overrides'`, making all public members of the `./prefab-overrides` module available at this index.

## Changing it
### Adding a new prefab feature
1. Implement the new feature in a new file (e.g., `./prefab/new-feature.ts`).
2. Add `export * from './new-feature'` to `src/prefab/index.ts`.
3. Update any necessary consumers or documentation.

## Contracts & pitfalls
- This file is purely a barrel export; it contains no runtime logic or state management.
- Changes here affect the public API surface of the entire prefab subsystem.

## Configuration
No configuration.
