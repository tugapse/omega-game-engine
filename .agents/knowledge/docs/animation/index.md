# Animation Subsystem Entry Point (`src/animation/index.ts`)

This file acts as the public facade, re-exporting the core components for animation clips and the animator logic from the animation subsystem.

## Look here to
- Access the main animation clip definitions
- Use the core animator logic within the system
- Find the primary entry points for animation features

## Not here
- Specific implementation details of `animation-clip` or `animator`
- Configuration settings for animation timing or interpolation

## How it works
### Re-exporting components
1. The module imports and re-exports everything from `./animation-clip`.
2. The module imports and re-exports everything from `./animator`.

## Changing it
### Exposing a new animation feature
1. Create the new implementation file (e.g., `./new-feature`).
2. Add `export * from './new-feature'` to `src/animation/index.ts`.
3. Update any consuming modules to use the new exported symbols.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
