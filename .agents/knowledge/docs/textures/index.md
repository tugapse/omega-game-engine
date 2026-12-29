# Textures Index (`src/textures/index.ts`)

This file aggregates and re-exports all texture-related components from the omega-engine, acting as a central entry point for texture types.

## Look here to
- Find all available texture implementations to use in the engine.
- See which specific texture types are available for export.
- Determine the primary entry point for accessing texture utilities.

## Not here
- Detailed implementation logic for any specific texture type (e.g., `texture`, `cubemap-texture`).
- Engine initialization or core system setup ([engine.ts](/engine.md)).
- General application entry points ([index.ts](/index.md)).

## How it works
Definitions only: no runtime flow. This file simply re-exports symbols from sibling modules: `texture`, `cubemap-texture`, `cubemap-file`, `file-cubemap`, `cubemap-versions`, `render-texture`, `texture-array`, and `alpha-cutout`.

## Changing it
### Adding a new texture type export
1. Create the new texture implementation file (e.g., `new-texture.ts`).
2. Add `export * from './new-texture'` to `src/textures/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
