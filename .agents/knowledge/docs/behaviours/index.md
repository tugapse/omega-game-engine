# Behaviours Index (`behaviours/index.ts`)

This file acts as a central export barrel, aggregating and exposing all available behaviour modules within the behaviours directory.

## Look here to
- see the complete list of available behaviours for export
- find the entry point for specific rendering behaviours like `mesh-renderer-behaviour`
- discover which behaviours are available for inclusion in a system

## Not here
- the implementation details of any specific behaviour (e.g., `camera-fly-behaviour`)
- the logic for how a behaviour is applied to an entity

## How it works
Definitions only: no runtime flow. This file exports all contents from the following modules: `./renderer/renderer-behaviour`, `./renderer/mesh-renderer-behaviour`, `./renderer/instanced-mesh-renderer-behaviour`, `./renderer/skinned-mesh-renderer-behaviour`, `./renderer/skybox-renderer`, `./entity-behaviour`, `./camera-fly-behaviour`, `./sun-behaviour`, and `./rotate-behaviour`.

## Changing it
### Adding a new behaviour
1. Create the new behaviour file (e.g., `new-behaviour.ts`) in the appropriate subdirectory.
2. Add `export * from './path/to/new-behaviour'` to `behaviours/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
