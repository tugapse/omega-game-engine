# DephFunction (`enums/gl/deph-function.enum.ts`)

This file defines an enumeration that maps standard WebGL depth testing constants to a TypeScript enumeration for use in rendering contexts.

## Look here to
- find the constant representing "less than" depth comparison for WebGL
- determine the value for "always pass" depth testing in WebGL
- see the mapping from TypeScript enum names to WebGL2RenderingContext values

## Not here
- WebGL rendering pipeline execution logic: Handled elsewhere.
- Specific WebGL context initialization: Handled elsewhere.

## How it works
Definitions only: no runtime flow. This file defines the `DephFunction` enum, which holds constants mirroring `WebGL2RenderingContext` values like `LESS`, `LEQUAL`, `GREATER`, `GEQUAL`, `EQUAL`, `ALWAYS`, and `NEVER`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The values in `DephFunction` must correspond exactly to the constants defined in `WebGL2RenderingContext`.
- Changes to the underlying WebGL constants will require updating this enum.

## Configuration
No configuration.
