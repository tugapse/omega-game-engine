# Textures Index (`src/textures/index.ts`)

This file aggregates and re-exports all texture-related components from the omega-engine, acting as a central entry point for texture types.

## Look here to
- access the primary texture implementation from the index
- find the export for cubemap textures
- locate the render texture definition
- import the texture array type

## Not here
- the specific implementation details of `texture` or `cubemap-texture` ([textures/texture.md](/src/textures/texture.md)).
- the overall engine bootstrapping process ([engine.md](/engine.md)).

## How it works
Definitions only: no runtime flow. This file serves purely as an aggregation point, exporting all public symbols from `./texture`, `./cubemap-texture`, and `./render-texture`.

## Changing it
### Adding a new texture type export
1. Create the new texture implementation file (e.g., `new-texture.ts`).
2. Add `export * from './new-texture'` to `src/textures/index.ts`.
3. Update any consuming modules that rely on this index.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
