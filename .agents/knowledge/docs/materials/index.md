# Material Index (`src/materials/index.ts`)

This file serves as a central export hub, aggregating and making specific material definitions available across the application.

## Look here to
- access the `ColorMaterial` definition from the main application code
- import `LitMaterial` for standard shaded surfaces
- find the entry point for `SkyboxMaterial` definitions
- ensure all material types are correctly exposed from the materials module

## Not here
- The detailed implementation logic for `ColorMaterial` ([./color-material.md](/src/materials/color-material.md))
- How the rendering engine consumes these materials ([engine.md](/engine.md))
- The top-level application entry point ([index.md](/index.md))

## How it works
Definitions only: no runtime flow. This file exports all public symbols from `./color-material`, `./lit-material`, `./unlit-material`, `./cubemap-material`, and `./skybox-material`.

## Changing it
### Adding a new material type
1. Create the new material definition file (e.g., `new-material.ts`).
2. Add `export * from './new-material'` to `src/materials/index.ts`.
3. Update any necessary consumers to use the new exported symbol.

## Contracts & pitfalls
- This file relies on the existence and correct export structure of all referenced material files.
- Changes to the exported symbols in any sub-module will immediately affect all consumers of this index.

## Configuration
No configuration.
