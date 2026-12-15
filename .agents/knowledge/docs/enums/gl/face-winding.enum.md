# FaceWinding (`enums/gl/face-winding.enum.ts`)

This file defines the enumeration for face winding order, mapping directly to constants used by WebGL rendering contexts.

## Look here to
- How do I specify counter-clockwise or clockwise face winding for WebGL?
- Where is the mapping between `FaceWinding` and `WebGL2RenderingContext` constants?
- What are the valid winding orders supported by the rendering pipeline?

## Not here
- The definition or usage of `WebGL2RenderingContext` itself.

## How it works
Definitions only: no runtime flow. This file defines the `FaceWinding` enum, which holds two members: `CounterClockwise` mapped to `WebGL2RenderingContext.CCW`, and `Clockwise` mapped to `WebGL2RenderingContext.CW`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The values in `FaceWinding` must correspond exactly to the constants defined in `WebGL2RenderingContext` for rendering to function correctly.

## Configuration
No configuration.
