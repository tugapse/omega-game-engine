# Entity Index (`src/entities/index.ts`)

This file aggregates and re-exports core entity components, including definitions for lights, cameras, base entities, and scene structures from the entities module.

## Look here to
- How do I access the main entity definitions from the entities module?
- Where are the exports for `lights`, `camera`, and `scene` located?
- Which core entity components are exposed by the `entities` module?

## Not here
- The specific implementation details of a `light` or `camera` entity ([./lights.md](/src/entities/lights.md), [./camera.md](/src/entities/camera.md)).
- The overall engine execution flow ([engine.md](/engine.md)).

## How it works
Definitions only: no runtime flow. This file acts purely as an aggregation point, re-exporting all symbols from `./lights`, `./camera`, `./entity`, and `./scene`.

## Changing it
### Re-exporting a new entity type
1. Create the new entity definition file (e.g., `new_entity.ts`).
2. Add `export * from './new_entity'` to `src/entities/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
