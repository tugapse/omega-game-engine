# Geometric Primitives Aggregator (`primitives/index.ts`)

This file aggregates and re-exports all defined geometric primitive types used throughout the omega-engine.

## Look here to
- Add a new geometric primitive type to the engine's available primitives.
- Find the entry point for any specific primitive type (e.g., sphere, cube).
- Understand which primitive implementations are currently exposed by the engine.

## Not here
- The specific implementation details of any primitive (e.g., how a cube is calculated): see the individual primitive files (e.g., [cube-primitive](/primitives/cube-primitive.md)).
- Engine initialization or overall system flow: see [engine.ts](/engine.md).

## How it works
Definitions only: no runtime flow. This file acts purely as a barrel export, making the contents of `./cube-primitive`, `./quad-primitive`, `./skybox-primitive`, `./sphere-primitive`, `./triangle-primitive`, `./plane-primitive`, and `./lathe-primitive` available under the `primitives` namespace.

## Changing it
### Adding a new primitive type
1. Create the implementation file for the new primitive (e.g., `new-primitive-primitive.ts`).
2. Add `export * from './new-primitive-primitive'` to `primitives/index.ts`.

## Contracts & pitfalls
- The structure relies on the existence of the specific primitive files listed in the exports.
- Changes to the exported names in the sub-modules must match expectations elsewhere in the engine.

## Configuration
No configuration.
