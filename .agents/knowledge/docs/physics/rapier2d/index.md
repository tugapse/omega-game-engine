# Rapier2D Index (`src/physics/rapier2d/index.ts`)

This file serves as the public entry point for the Rapier2D physics module, re-exporting core components from its backend and shape definitions.

## Look here to
- Access the main Rapier2D backend implementation.
- Use the defined plane values within the physics simulation.
- Utilize the specific plane shape definitions for physics objects.

## Not here
- Detailed implementation logic for the physics simulation: found in [physics/rapier2d/rapier2d-backend.md](/physics/rapier2d/rapier2d-backend.md).
- Specific shape definitions: found in [physics/rapier2d/plane-shapes.md](/physics/rapier2d/plane-shapes.md).

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./rapier2d-backend`, `./plane-values`, and `./plane-shapes`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
