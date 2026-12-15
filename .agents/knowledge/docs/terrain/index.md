# Terrain Module Aggregator (`src/terrain/index.ts`)

This file acts as the central export hub for the entire terrain module, aggregating and exposing all related components for terrain generation, rendering, and modification.

## Look here to
- Find all available terrain generation components (e.g., noise, biomes).
- Access specific terrain modification logic like erosion or growth.
- Locate the entry points for terrain rendering and mesh handling.
- See the complete list of sub-modules available under the terrain namespace.

## Not here
- The specific implementation details of terrain data structures are in [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The core engine lifecycle management is defined in [engine.md](/engine.md).
- The top-level application entry points are in [index.md](/index.md).

## How it works
### Exporting Terrain Components
1. The file executes a series of `export * from './...'` statements, which makes all public symbols from the listed sub-modules available directly under the `terrain` namespace (or as direct exports depending on usage context).
2. This process aggregates functionality from `terrain-data`, `terrain-noise`, `terrain-biomes`, `terrain-mesh`, and various procedural generation/modification modules like `terrain-erosion` and `terrain-grow`.

## Changing it
### Exposing a new terrain feature
1. Create the new feature module (e.g., `terrain-new-feature.ts`).
2. Add `export * from './terrain-new-feature'` to `src/terrain/index.ts`.
3. Update any consuming code that relies on the terrain module to use the new export.

## Contracts & pitfalls
- This file relies entirely on the exported symbols from its imported sub-modules being stable and correctly typed.
- Changes to the internal structure of any sub-module (e.g., renaming a function in `terrain-noise`) will require updating the corresponding export here if the symbol name changes.

## Configuration
No configuration.
