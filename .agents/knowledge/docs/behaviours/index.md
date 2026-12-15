# behaviours/index.ts (`behaviours/index.ts`)

This file aggregates and re-exports specific behaviour implementations for rendering, entities, cameras, and environmental effects from the omega-engine.

## Look here to
- find all available rendering behaviours for the engine
- locate the entry point for entity behaviours
- see which camera or environmental behaviours are exposed
- check which specific renderer implementations are available

## Not here
- the implementation details of any specific renderer behaviour (e.g., [renderer-behaviour](/behaviours/renderer/renderer-behaviour.md))
- the core engine initialization logic ([engine.ts](/engine.md))
- the main application entry point ([index.ts](/index.md))

## How it works
### Exporting behaviours
1. The file uses `export * from` to re-export all contents from `./renderer/renderer-behaviour`.
2. It re-exports all contents from `./renderer/mesh-renderer-behaviour`.
3. It re-exports all contents from `./renderer/instanced-mesh-renderer-behaviour`.
4. It re-exports all contents from `./renderer/skinned-mesh-renderer-behaviour`.
5. It re-exports all contents from `./renderer/skybox-renderer`.
6. It re-exports all contents from `./entity-behaviour`.
7. It re-exports all contents from `./camera-fly-behaviour`.
8. It re-exports all contents from `./sun-behaviour`.
9. It re-exports all contents from `./rotate-behaviour`.

## Changing it
### Adding a new behaviour module
1. Create the new behaviour file (e.g., `new-behaviour.ts`) in the appropriate subdirectory (e.g., `./renderer/`).
2. Add a corresponding `export * from './path/to/new-behaviour'` line to `behaviours/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
