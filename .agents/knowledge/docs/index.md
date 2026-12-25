# Omega Engine Entry Point (`src/index.ts`)

This file acts as the central aggregation point, re-exporting all core modules, components, and utilities of the Omega Engine under a single namespace.

## Look here to
- find the main entry point for accessing any core engine subsystem (e.g., physics, rendering, audio).
- determine which modules are available for export when consuming the Omega Engine API.
- locate the specific module responsible for a feature like terrain or shaders.

## Not here
- detailed implementation logic for any specific subsystem (e.g., how `physics` works, is detailed in [physics](/src/physics.md)).
- configuration settings for individual modules; these are managed within the respective module files.

## How it works
### Exporting Core Modules
1. The file executes a series of `export * from './[module]'` statements.
2. Each statement pulls all public symbols from the corresponding module file (e.g., `./core`, `./managers`) and makes them available directly from `src/index.ts`.

## Changing it
### Adding a new engine subsystem
1. Create the new module file (e.g., `src/new-feature.ts`).
2. Add `export * from './new-feature'` to `src/index.ts` to expose it as a top-level API component.

## Contracts & pitfalls
- This file is purely an aggregation layer; it imposes no runtime contracts or logic flow.
- Changes here affect the entire public API surface of the Omega Engine.

## Configuration
No configuration.
