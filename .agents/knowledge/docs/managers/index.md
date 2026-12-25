# Core Managers Index (`src/managers/index.ts`)

This file aggregates and re-exports the core system managers of the omega-engine, providing a unified entry point for accessing components like event handling, dependency resolution, input processing, and scene management.

## Look here to
- access the main entry points for the engine's core managers
- find where `engine-event-manager`, `dependency-manager`, `input-manager`, or `scene-manager` are exposed
- see which specific manager modules are bundled into the main engine export set

## Not here
- the implementation details of the event handling logic ([engine-event-manager](/src/managers/engine-event-manager.md)).
- the specific rules for dependency resolution ([dependency-manager](/src/managers/dependency-manager.md)).
- the structure of the scene definitions ([scenes](/src/managers/scenes.md)).

## How it works
### Exporting Core Managers
1. The file imports all necessary exports from `./engine-event-manager`, `./dependency-manager`, `./input-manager`, and `./scene-manager`.
2. It then re-exports these entire modules, making them available directly under the `managers` namespace (or equivalent import structure).
3. It also re-exports the contents of `./scenes`.

## Changing it
### Adding a new core manager
1. Create the new manager file (e.g., `./new-manager`).
2. Add `export * from './new-manager';` to `src/managers/index.ts`.
3. Update any consuming code that relies on the unified manager export.

## Contracts & pitfalls
- This file acts purely as an aggregation layer; it imposes no runtime logic or state management itself.
- Changes here affect every consumer relying on the unified manager export structure.

## Configuration
No configuration.
