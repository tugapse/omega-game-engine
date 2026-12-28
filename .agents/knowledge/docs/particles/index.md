# Particle System Components (`particles/index.ts`)

This file serves as a central export barrel, aggregating all core components and modules related to particle system logic.

## Look here to
- Access the main entry points for particle simulation logic.
- Find all available particle system configuration types or settings.
- Locate implementations for particle rendering or visual effects like trails and shaders.
- See the complete list of available particle system sub-components.

## Not here
- The detailed implementation logic for any specific particle component (e.g., `particle-emitter` or `particle-simulation`).
- The definition of the particle system's overall runtime behavior or state management.

## How it works
Definitions only: no runtime flow. This file aggregates exports from numerous sibling modules, making them available under the `particles` namespace.

### Exporting Components
The file exports all contents from `./particle-step`, `./particle-value`, `./color-gradient`, `./particle-settings`, `./particle-buffer`, `./emission-shape`, `./particle-emitter`, `./particle-noise`, `./particle-frames`, `./particle-variants`, `./particle-collision`, `./particle-trails`, `./particle-simulation`, `./particle-sub-emitters`, `./particle-sorter`, `./particle-instances`, `./particle-shader`, `./particle-trail-look`, `./particle-system-behaviour`, and `./particle-noise`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
