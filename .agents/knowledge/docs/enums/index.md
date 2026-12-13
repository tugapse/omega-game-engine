# Enums Index (`enums/index.ts`)

This file aggregates and re-exports various enumeration types used throughout the system from their respective submodule files.

## Look here to
- Find all available enumeration types used across the codebase.
- Determine which specific enum file defines a particular type (e.g., `gl` or `render-layer`).
- See the complete set of available enum definitions for system components.

## Not here
- The specific values or members within any of the exported enums (e.g., the members of `gl.enum`).
- The runtime logic that consumes these enum values.

## How it works
Definitions only: no runtime flow. This file acts as a central export point, making all enums from `./gl`, `./class-type.enum`, `./cubemap-side.enum`, `./entity-type.enum`, `./gl-primitive-type.enum`, `./render-layer.enum`, and `./shader-uniforms.enum` available under the root namespace.

## Changing it
### Adding a new enum type
1. Create the new enum definition file (e.g., `new-type.enum.ts`).
2. Add an export statement to `enums/index.ts` referencing the new file (e.g., `export * from './new-type.enum';`).

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
