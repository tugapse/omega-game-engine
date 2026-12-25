# Spatial Indexing Components (`core/spatial/index.ts`)

This file aggregates and re-exports the primary spatial indexing structures available in the repository.

## Look here to
- Use the `Box` structure for spatial queries.
- Access the `QuadTree` implementation for 2D spatial partitioning.
- Utilize the `LooseTree` structure for bounding volume hierarchies.
- Find the entry point for spatial data structures.

## Not here
- The specific implementation details of `Box` are in [core/spatial/box.md](/core/spatial/box.md).
- The logic for building or querying the `QuadTree` is in [core/spatial/quad-tree.md](/core/spatial/quad-tree.md).
- The internal mechanics of the `LooseTree` are in [core/spatial/loose-tree.md](/core/spatial/loose-tree.md).

## How it works
Definitions only: no runtime flow. This file serves as a barrel export, making the contents of `./box`, `./quad-tree`, and `./loose-tree` available under the `core/spatial` namespace.

## Changing it
### Adding a new spatial structure
1. Create the new spatial structure file (e.g., `new-structure.ts`) in `core/spatial/`.
2. Add `export * from './new-structure';` to `core/spatial/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
