# Behaviours Index (`src/behaviours/index.ts`)

This file aggregates and re-exports specific behaviour implementations for rendering, entities, cameras, and environmental effects within the omega-engine.

## Look here to
- find all available behaviour modules for the engine
- see which specific renderer behaviours are exposed
- locate the entry point for entity or camera behaviours

## Not here
- the implementation details of `renderer-behaviour` ([behaviours/renderer/renderer-behaviour.md]).
- the specific logic of `entity-behaviour` ([behaviours/entity-behaviour.md]).
- configuration settings for any of these behaviours.

## How it works
### Exporting behaviours
1. The file uses `export * from` to re-export all contents from `./renderer/renderer-behaviour`.
2. It re-exports all contents from `./renderer/mesh-renderer-behaviour`.
3. It re-exports all contents from `./renderer/instanced-mesh-renderer-behaviour`.
4. It re-exports all contents from `./renderer/skinned-mesh-renderer-behaviour`.
5. It re-exports all contents from `./renderer/skybox-renderer`.
6. It re-exports all contents from `./entity-behaviour`.
7. It re-exports all contents from `./script-behaviour`.
8. It re-exports all contents from `./camera-fly-behaviour`.
9. It re-exports all contents from `./sun-behaviour`.
10. It re-exports all contents from `./rotate-behaviour`.

## Changing it
### Adding a new behaviour module
1. Create the new behaviour file (e.g., `new-behaviour.ts`) in the appropriate subdirectory (e.g., `./renderer/`).
2. Add a corresponding `export * from './path/to/new-behaviour'` line to `src/behaviours/index.ts`.

## Contracts & pitfalls
- This file acts purely as an aggregator; it imposes no runtime logic or contracts on the behaviours it exports.
- Changes here affect the public API surface for all consumers of this index file.

## Configuration
No configuration.
