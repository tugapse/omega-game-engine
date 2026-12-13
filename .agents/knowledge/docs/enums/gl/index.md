# enums/gl/index.ts (enums/gl/index.md)

This file serves as a barrel export, aggregating all OpenGL-related enumeration types from submodules into a single entry point.

## Look here to
- Access all OpenGL enumeration types from a single import path.
- Find the definitive list of available GL enums for use in rendering pipelines.
- See which specific GL enum types are exposed by this module.

## Not here
- The definition or specific values of any individual GL enum (e.g., `blend.enum`).
- Logic for how these enums are used in rendering or shader compilation.

## How it works
Definitions only: no runtime flow. This file exports all symbols exported by `./blend.enum`, `./clear-mask.enum`, `./cull-face.enum`, `./deph-function.enum`, and `./face-winding.enum`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
