# GLPrimitiveType (`enums/gl-primitive-type.enum.ts`)

This file defines the enumeration `GLPrimitiveType`, which maps to standard WebGL constants specifying how vertices should be interpreted and rendered as graphics primitives.

## Look here to
- What are the exact numeric values for rendering points, lines, or triangles in WebGL?
- How do I determine the correct primitive type for a set of vertices?
- Where are the constants for `POINTS`, `LINES`, `TRIANGLE_STRIP`, etc., defined?

## Not here
- Logic for rendering or drawing calls: This enum only defines the type, not the execution.
- WebGL context setup or initialization: This file only provides the type identifiers.

## How it works
Definitions only: no runtime flow. This file defines the `GLPrimitiveType` enum, which contains constant values (e.g., `POINTS = 0x0000`, `TRIANGLES = 0x0004`) representing different rendering modes for WebGL.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The values defined here must correspond exactly to the expected WebGL constants used by the rendering backend.
- Changing these values will break compatibility with any system expecting the standard WebGL constant mapping.

## Configuration
No configuration.
