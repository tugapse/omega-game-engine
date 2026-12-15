# enums/gl/index.ts

This file acts as a central export index, aggregating various enumeration types used throughout the OpenGL rendering pipeline.

## Look here to
- find all available OpenGL enumeration types for the rendering pipeline
- see which specific GL enumeration files are being exposed
- locate the definitions for blend, clear-mask, cull-face, deph-function, or face-winding enums

## Not here
- the specific definition or values for any individual GL enum (e.g., `BlendMode`)
- the runtime logic that consumes these enumerations

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./blend.enum`, `./clear-mask.enum`, `./cull-face.enum`, `./deph-function.enum`, and `./face-winding.enum`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
