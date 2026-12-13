# Material Index (`src/materials/index.ts`)

This file serves as the public entry point for exporting all defined material types within the materials module.

## Look here to
- How do I access the `color-material` or `lit-material` from the main application?
- Where are all the material definitions consolidated for use across the project?
- Which specific material types are available for export from the `materials` package?

## Not here
- The internal implementation details of `color-material` or `lit-material` ([materials/color-material.md](/src/materials/color-material.md)).
- How a specific material is initialized or used in a rendering pipeline.

## How it works
### Exporting Materials
1. The module imports all definitions from `./color-material`, `./lit-material`, `./unlit-material`, `./cubemap-material`, and `./skybox-material`.
2. It then re-exports all members from these source files, making them available under the `materials` namespace.

## Changing it
### Adding a new material type
1. Create the new material file (e.g., `new-material.ts`) in the `src/materials/` directory.
2. Add `export * from './new-material'` to `src/materials/index.ts`.

## Contracts & pitfalls
- This file acts purely as an aggregation point; it imposes no runtime logic or state management.
- Changes here directly affect the public API surface of the `materials` module.

## Configuration
No configuration.
