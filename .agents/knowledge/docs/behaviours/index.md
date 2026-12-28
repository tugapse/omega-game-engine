# behaviours/index.ts (`behaviours/index.ts`)

This file aggregates and re-exports specific behaviour implementations for rendering, entities, cameras, and environmental effects from various submodules.

## Look here to
- find all available rendering behaviours (e.g., mesh, instanced mesh, skinned mesh).
- access behaviours related to entity lifecycle or scripting.
- locate specific camera control behaviours like orbit or fly.
- see the entry point for environmental effects like sun movement.

## Not here
- the specific implementation details of `renderer-behaviour` ([behaviours/renderer/renderer-behaviour.md]).
- the logic for entity management ([behaviours/entity-behaviour.md]).
- the core engine initialization logic ([engine.md]).

## How it works
### Exporting behaviours
1. The file executes a series of `export * from './...'` statements, which makes all public members from the specified submodules available directly under the `behaviours/index.ts` namespace.

## Changing it
### Adding a new behaviour module
1. Create the new behaviour implementation file in the appropriate subdirectory (e.g., `./renderer/new-behaviour`).
2. Add a corresponding `export * from './new-behaviour'` line to `behaviours/index.ts`.

## Contracts & pitfalls
- Changes to the exported APIs of any underlying module (e.g., `renderer-behaviour`) will break consumers relying on this index.
- This file acts purely as a re-export layer; it introduces no new runtime logic or contracts itself.

## Configuration
No configuration.
