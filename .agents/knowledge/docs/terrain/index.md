# Terrain Module Index (`src/terrain/index.ts`)

This file acts as a barrel export, aggregating and exposing all submodules related to terrain generation, rendering, and simulation within the repository.

## Look here to
- access the core terrain data structures and logic
- find the implementation details for terrain noise generation
- locate the specific code for biome definitions and rules
- see how terrain meshes are constructed and rendered
- find the entry point for terrain simulation behaviors (e.g., erosion, growth)

## Not here
- The specific implementation of terrain data structures (see [terrain/terrain-data.md](/src/terrain/terrain-data.md)).
- The rendering pipeline details (see [terrain/terrain-chunk-renderer.md](/src/terrain/terrain-chunk-renderer.md)).
- The specific configuration for terrain materials (see [terrain/terrain-material.md](/src/terrain/terrain-material.md)).

## How it works
### Barrel Export
1. The file imports all modules from `./terrain-data` through `./terrain-cave-draft`.
2. It re-exports all contents from these submodules, making them available under the `terrain` namespace.

## Changing it
### Exposing a new terrain feature
1. Create the new feature module (e.g., `src/terrain/new-feature.ts`).
2. Add `export * from './new-feature'` to `src/terrain/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
