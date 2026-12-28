# Core Managers Index (`src/managers/index.ts`)

This file aggregates and re-exports essential system managers, providing a single point of access for core engine components like event handling, dependency resolution, input processing, and scene management.

## Look here to
- Access the primary entry points for the event system in the engine.
- Find the centralized location for dependency resolution logic.
- Locate the interfaces for handling user input across the application.
- Determine how scene lifecycle management is exposed.
- See where scene definitions and loading utilities are consolidated.

## Not here
- The specific implementation details of the event manager ([engine-event-manager](/src/managers/engine-event-manager.md)).
- The logic for resolving dependencies ([dependency-manager](/src/managers/dependency-manager.md)).
- The concrete definition of a scene ([scenes](/src/managers/scenes.md)).

## How it works
Definitions only: no runtime flow. This file acts purely as an aggregation point, re-exporting all public interfaces from its constituent manager modules.

## Changing it
### Exposing a new core manager
1. Create the new manager file (e.g., `src/managers/new-manager.ts`).
2. Add `export * from './new-manager';` to `src/managers/index.ts`.
3. Update any consuming code that relies on this index to use the new export.

## Contracts & pitfalls
- This file relies on the exported interfaces from all included modules remaining stable for consumers.
- Changes to the export structure of any underlying manager will immediately affect all consumers of this index.

## Configuration
No configuration.
