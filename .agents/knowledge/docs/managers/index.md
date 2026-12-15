# Core Managers Index (`managers/index.ts`)

This file aggregates and re-exports the primary system managers—Event, Dependency, Input, and Scene—providing a unified entry point for the omega-engine components.

## Look here to
- Access the main entry points for the engine's core services.
- Find the consolidated list of available system managers.
- Determine which manager handles event dispatching or scene state.

## Not here
- The specific implementation details of the `EngineEventManager` ([managers/engine-event-manager.md](/managers/engine-event-manager.md)).
- How dependencies are resolved ([managers/dependency-manager.md](/managers/dependency-manager.md)).
- The logic for processing user input ([managers/input-manager.md](/managers/input-manager.md)).
- The methods for manipulating the active scene ([managers/scene-manager.md](/managers/scene-manager.md)).

## How it works
### Exporting Core Managers
1. The file imports all exported symbols from `./engine-event-manager`, `./dependency-manager`, `./input-manager`, and `./scene-manager`.
2. It re-exports these symbols, making them available under the root `managers` namespace.

## Changing it
### Adding a new core manager
1. Create the new manager file (e.g., `new-manager.ts`) in the `managers` directory.
2. Add `export * from './new-manager';` to `managers/index.ts`.
3. Update any consumers that rely on the unified manager access point.

## Contracts & pitfalls
- This file acts purely as an aggregation layer; it enforces no runtime contracts itself.
- Changes to the exported symbols in any underlying manager file will immediately affect all consumers using this index.

## Configuration
No configuration.
