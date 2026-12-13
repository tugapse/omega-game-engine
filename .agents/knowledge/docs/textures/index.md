# Textures Index (`src/textures/index.ts`)

This file aggregates and re-exports all texture-related components from the `textures` directory.

## Look here to
- find all available texture types exposed by the textures module
- see which specific texture implementations are available for use
- determine the entry point for accessing texture classes

## Not here
- implementation details of `Texture`, `CubemapTexture`, etc. (See individual texture files)

## How it works
Definitions only: no runtime flow. This file serves as a barrel export, making components from `./texture`, `./cubemap-texture`, `./render-texture`, and `./texture-array` available under the `textures` namespace.

## Changing it
### Adding a new texture type
1. Create the new texture implementation file (e.g., `new-texture.ts`).
2. Add `export * from './new-texture'` to `src/textures/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
