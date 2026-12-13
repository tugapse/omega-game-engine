# Physics Module Aggregator (`src/physics/index.ts`)

This file aggregates and re-exports all core physics components, including backend implementations, world simulation logic, and specific body/collider behaviors.

## Look here to
- access the primary physics simulation entry points
- use the `rapier-backend` implementation for physics calculations
- import specific behaviors like `rigid-body-behaviour` or `collider-behaviour`
- find the main `physics-world` simulation context

## Not here
- detailed implementation logic for physics calculations (found in `./physics-backend` or `./rapier-backend`)
- specific configuration settings for the physics engine (check related configuration files)

## How it works
### Aggregating Physics Exports
1. The file acts as a central export point, re-exporting all public symbols from `./physics-backend`.
2. It re-exports all public symbols from `./physics-world`.
3. It re-exports all public symbols from `./rigid-body-behaviour`.
4. It re-exports all public symbols from `./collider-behaviour`.
5. It re-exports all public symbols from `./rapier-backend`.

## Changing it
### Adding a new physics subsystem
1. Create the new physics module file (e.g., `new-module.ts`).
2. Add `export * from './new-module'` to `src/physics/index.ts`.
3. Update documentation or consumers to reflect the new exported symbols.

## Contracts & pitfalls
- This file is purely an aggregation layer; it imposes no runtime logic or contracts itself.
- Changes require updating consumers that rely on the specific re-exported symbols from the underlying modules.

## Configuration
No configuration.
