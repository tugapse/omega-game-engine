# Enums Index (`src/enums/index.ts`)

This file aggregates and re-exports all defined enumeration types used across the Omega Engine from specific enum definition files.

## Look here to
- find the complete list of available enumeration types for the engine
- determine which enum file defines a specific type (e.g., `gl` or `entity-type`)
- centralize imports of all engine enumerations

## Not here
- the definition or structure of any specific enumeration type (see `./gl.enum`, `./entity-type.enum`, etc.)
- runtime logic or usage examples of the enumerations

## How it works
Definitions only: no runtime flow. This file acts purely as an aggregation point, exporting all symbols from `./gl`, `./class-type.enum`, `./cubemap-side.enum`, `./entity-type.enum`, `./gl-primitive-type.enum`, `./render-layer.enum`, and `./shader-uniforms.enum`.

## Changing it
### Adding a new enumeration type
1. Create the new enum definition file (e.g., `new-type.enum.ts`).
2. Add `export * from './new-type.enum';` to `src/enums/index.ts`.

## Contracts & pitfalls
- This file relies on the existence and correct export structure of all referenced files (`./gl`, `./class-type.enum`, etc.).
- Modifying the export structure of any underlying enum file will affect consumers relying on this index.

## Configuration
No configuration.
