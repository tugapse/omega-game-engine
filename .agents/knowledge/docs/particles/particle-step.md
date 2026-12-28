# Particle Step (`particles/particle-step.ts`)

This file defines the constant time interval used for advancing particle simulations.

## Look here to
- change the simulation frame rate or step duration
- find the default time step used across particle systems
- adjust the `PARTICLE_STEP` value for performance testing

## Not here
- logic for particle movement or rendering
- configuration for particle system initialization

## How it works
Definitions only: no runtime flow. The constant `PARTICLE_STEP` is defined as the reciprocal of 60, representing the time in seconds for one simulation step.

## Changing it
### Adjusting the simulation frame rate
1. Modify the value of `PARTICLE_STEP` in `particles/particle-step.ts`.
2. Ensure any dependent simulation loops or rendering systems correctly interpret the new step time.

## Contracts & pitfalls
- The value of `PARTICLE_STEP` is fixed at $1/60$ unless explicitly changed in this file.
- Changes to this constant will affect the temporal accuracy of all particle simulations relying on it.

## Configuration
No configuration.
