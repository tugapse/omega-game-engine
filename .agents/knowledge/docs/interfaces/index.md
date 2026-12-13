# Interfaces Index (`src/interfaces/index.ts`)

This file acts as a central barrel export, aggregating and re-exporting various interface definitions from submodules within the interfaces directory.

## Look here to
- find all available interface definitions for the system
- see which specific interface files are exposed by the interfaces module
- locate the definition for `Cubemap` or `MeshData` interfaces

## Not here
- the specific implementation details of any exported interface
- runtime logic or behavior associated with these interfaces
- configuration settings for the system

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./blend-mode`, `./class-metadata`, `./cubemap`, `./json-serialized-data`, `./meshData`, `./renderer-behaviour`, and `./scene-behaviour`.

## Changing it
### Adding a new interface export
1. Create the new interface file (e.g., `new-interface.ts`) in `src/interfaces/`.
2. Add `export * from './new-interface';` to `src/interfaces/index.ts`.

## Contracts & pitfalls
- This file is purely for re-exporting; any changes to the underlying interface definitions must be made in the specific submodule files.

## Configuration
No configuration.
