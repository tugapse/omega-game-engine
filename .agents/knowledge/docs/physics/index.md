# Physics Module Entry Point (`physics/index.ts`)

This file aggregates and re-exports the core components for physics simulation, world management, rigid body behavior, collision handling, and the Rapier backend.

## Look here to
- access the main physics simulation components from the module
- find the entry point for world management within the physics system
- locate the specific implementations for rigid body or collider behavior
- see which backend library is being used for physics calculations

## Not here
- detailed implementation logic for collision detection (see `./collider-behaviour`)
- configuration settings for the physics engine (see `./physics-backend`)
- the specific definition of a rigid body (see `./rigid-body-behaviour`)

## How it works
### Re-exporting Physics Components
1. The module imports and re-exports all public interfaces from `./physics-backend`.
2. It re-exports all public interfaces from `./physics-world`.
3. It re-exports all public interfaces from `./rigid-body-behaviour`.
4. It re-exports all public interfaces from `./collider-behaviour`.
5. It re-exports all public interfaces from `./rapier-backend`.

## Changing it
### Adding a new physics subsystem
1. Create the new subsystem file (e.g., `./new-system`).
2. Add `export * from './new-system'` to `physics/index.ts`.
3. Update any consuming code to use the newly exported symbols.

## Contracts & pitfalls
- This file acts purely as an aggregation layer; it imposes no runtime contracts itself.
- Changes to the internal APIs of `./physics-backend`, `./physics-world`, etc., will require updating consumers of this index file.

## Configuration
No configuration.
