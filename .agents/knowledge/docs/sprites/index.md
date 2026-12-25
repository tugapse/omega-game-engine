# Sprite Component Guide (`src/sprites/index.ts`)

This file serves as a barrel export, aggregating and exposing all core sprite, tile, and shape related modules within the sprites directory.

## Look here to
- find all available sprite-related classes and functions for use in the system
- see which specific sprite behaviors or rendering components are available
- locate the entry point for tile grid and tilemap functionality

## Not here
- implementation details of `sprite-sheet` or `sprite-mesh`
- logic for how `sprite-animator-behaviour` functions
- specific configuration settings for rendering

## How it works
Definitions only: no runtime flow. This file aggregates exports from several sibling modules: `sorting-layers`, `sprite-sheet`, `sprite-mesh`, `sprite-renderer-behaviour`, `sprite-clip-player`, `sprite-animator-behaviour`, `tile-grid`, `tilemap-behaviour`, `shape-path`, `shape-fill`, `sprite-shape-mesh`, `sprite-shape-behaviour`, and `shadows-2d`.

## Changing it
### Adding a new sprite feature
1. Create the new module file (e.g., `new-feature.ts`) in `src/sprites/`.
2. Add `export * from './new-feature';` to `src/sprites/index.ts`.
3. Update any consuming modules that rely on the new feature's API.

## Contracts & pitfalls
- This file acts purely as an aggregation point; it imposes no runtime contracts itself.
- Changes here affect every consumer that imports from `src/sprites/index.ts`.

## Configuration
No configuration.
