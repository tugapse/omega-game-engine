# Textures Index (`src/textures/index.ts`)

This file aggregates and re-exports various texture-related components from the omega-engine.

## Look here to
- Export a specific texture type (e.g., `RenderTexture` or `CubemapTexture`) from the engine.
- Change the set of available texture implementations exposed by the engine.
- Find the primary entry point for texture definitions across the engine.

## Not here
- The implementation details of a specific texture type (e.g., how `texture` works). Refer to the individual component files.
- Engine initialization logic. See [engine.md](/engine.md).

## How it works
### Exporting Texture Components
1. The module uses `export * from './texture'` to expose all symbols from the `./texture` module.
2. It sequentially exports symbols from `./cubemap-texture`, `./render-texture`, `./texture-array`, and `./alpha-cutout`.

## Changing it
### Adding a new texture type
1. Create the new texture implementation file (e.g., `./new-texture`).
2. Add `export * from './new-texture'` to `src/textures/index.ts`.

## Contracts & pitfalls
- This file acts purely as an aggregation layer; it does not contain runtime logic or state.
- Changes here affect the public API surface of the texture subsystem.

## Configuration
No configuration.
