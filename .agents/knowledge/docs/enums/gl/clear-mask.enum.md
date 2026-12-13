# ClearMask (`enums/gl/clear-mask.enum.ts`)

This file defines an enumeration, `ClearMask`, which provides bitwise combinations of flags used to specify which buffers (color, depth, stencil) should be cleared during a WebGL rendering operation.

## Look here to
- find the standard bitmasks for clearing the color, depth, or stencil buffers in WebGL.
- determine the combined mask for clearing both color and depth buffers (`ColorAndDepth`).
- see the exact bitwise values corresponding to `WebGL2RenderingContext` constants.

## Not here
- The implementation details of `WebGL2RenderingContext` itself, which is referenced here.

## How it works
Definitions only: no runtime flow. The enum maps named constants (`Color`, `Depth`, `Stencil`, `ColorAndDepth`) to specific bitwise flags derived from `WebGL2RenderingContext`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The values are directly dependent on the constants provided by `WebGL2RenderingContext`. Changing these values without understanding the underlying WebGL context behavior will break rendering.
- `ColorAndDepth` is defined as a bitwise OR of `Color` and `Depth`.

## Configuration
No configuration.
