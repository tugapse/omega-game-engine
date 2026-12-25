# Physics Module Entry Point (`physics/index.ts`)

This file acts as the primary aggregation point for the physics module, re-exporting core components for world management, rigid body behavior, and the Rapier backend implementations.

## Look here to
- Access the main entry points for physics simulation components.
- Find the specific implementations for Rapier 2D and the general physics backend.
- Locate the definitions for physics world management and scene settings.

## Not here
- Detailed logic for rigid body behavior: defined in `./rigid-body-behaviour`.
- Collision handling specifics: defined in `./collider-behaviour`.
- The actual simulation loop execution: likely within `./physics-world`.

## How it works
### Module Export Aggregation
1. The module aggregates exports from `./physics-backend`, `./physics-world`, `./scene-physics-settings`, `./rigid-body-behaviour`, `./collider-behaviour`, `./rapier-backend`, and `./rapier2d`.
2. This structure allows consumers to import specific physics functionalities from the top-level `physics` namespace.

## Changing it
### Adding a new physics sub-component
1. Create the new physics component file (e.g., `new-feature.ts`).
2. Add `export * from './new-feature'` to `physics/index.ts`.
3. Update any consumers that rely on the new feature to import from the main physics module.

## Contracts & pitfalls
- This file is a pure re-export mechanism; it imposes no runtime logic or state management.
- Changes here affect the entire public API surface of the physics module.

## Configuration
No configuration.
