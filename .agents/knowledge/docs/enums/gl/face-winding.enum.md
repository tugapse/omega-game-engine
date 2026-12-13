# FaceWinding (`enums/gl/face-winding.enum.ts`)

This file defines an enumeration that maps to WebGL rendering context winding order constants, specifying whether geometry is defined counter-clockwise or clockwise.

## Look here to
- How do I reference the WebGL winding order constants in my rendering logic?
- What are the exact numerical values for CounterClockwise and Clockwise winding?
- Where is the default WebGL winding order defined?

## Not here
- The specific implementation details of `WebGL2RenderingContext` are not present here.

## How it works
Definitions only: no runtime flow. This file defines the `FaceWinding` enum, which holds two members: `CounterClockwise` (set to `WebGL2RenderingContext.CCW`) and `Clockwise` (set to `WebGL2RenderingContext.CW`).

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The values assigned to `CounterClockwise` and `Clockwise` must correspond to the expected constants provided by `WebGL2RenderingContext`.

## Configuration
No configuration.
