# GLPrimitiveType (`enums/gl-primitive-type.enum.ts`)

This file defines the enumeration `GLPrimitiveType`, which maps to standard WebGL constants specifying how vertices should be interpreted for rendering primitives.

## Look here to
- Add support for a new WebGL primitive type constant.
- Determine the correct primitive type for a rendering operation.
- Find the numerical value corresponding to a specific rendering primitive (e.g., `LINES`).

## Not here
- Logic for rendering or drawing calls: Handled elsewhere in the rendering pipeline.
- Detailed descriptions of vertex data layout: This enum only specifies connectivity, not data structure.

## How it works
Definitions only: no runtime flow. This file defines the `GLPrimitiveType` enum, which holds constant numerical values (0x0000 through 0x0006) corresponding to specific WebGL rendering modes like `POINTS`, `LINES`, and `TRIANGLES`.

## Changing it
### Adding a new primitive type
1. Define the new constant within `GLPrimitiveType`.
2. Assign the corresponding WebGL constant value to the new member.
3. Update any consuming code that uses this enum to recognize the new type.

## Contracts & pitfalls
- The values assigned must strictly correspond to the expected WebGL constants for correct rendering behavior.
- Relying on the specific numerical order is brittle; use the named constants.

## Configuration
No configuration.
