# Material Index (`src/materials/index.ts`)

This file serves as a central export hub, aggregating and making specific material definitions from various submodules available throughout the application.

## Look here to
- Access a specific material type like `ColorMaterial` or `LitMaterial` from a single entry point.
- See what material definitions are available for export in the rendering engine.
- Understand which material types are currently exposed by the materials module.

## Not here
- The implementation details of any specific material (e.g., how `LitMaterial` calculates lighting).
- The core rendering loop logic (see [engine.md](/engine.md)).
- Asset loading mechanisms (see [material-assets](/materials/material-assets.md)).

## How it works
Definitions only: no runtime flow. This file uses ES module exports (`export * from`) to re-export all public symbols from `./color-material`, `./lit-material`, `./unlit-material`, `./cubemap-material`, `./skybox-material`, and `./material-assets`.

## Changing it
### Adding a new material type
1. Create the new material definition file (e.g., `new-material.ts`) in the `src/materials/` directory.
2. Add `export * from './new-material'` to `src/materials/index.ts`.
3. Update any consuming code that needs the new material type.

## Contracts & pitfalls
- Consumers must import from `materials/index.ts` to access all aggregated material types.
- The structure relies on the submodules exporting their public API correctly.

## Configuration
No configuration.
