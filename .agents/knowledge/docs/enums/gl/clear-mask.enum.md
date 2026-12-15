# ClearMask (`enums/gl/clear-mask.enum.ts`)

This file defines bitmasks that specify which buffers (color, depth, stencil) must be cleared during a WebGL rendering operation.

## Look here to
- How do I specify clearing only the color buffer in WebGL?
- What is the combined mask for clearing color and depth buffers?
- Where are the specific WebGL buffer bit constants defined?

## Not here
- The actual rendering logic that uses these masks is elsewhere.
- The definition of `WebGL2RenderingContext` constants is external to this file.

## How it works
### Defining Buffer Clear Masks
1. The `ClearMask` enum maps specific buffer clearing requirements to bitwise combinations of WebGL constants.
2. `Color` is set to `WebGL2RenderingContext.COLOR_BUFFER_BIT`.
3. `Depth` is set to `WebGL2RenderingContext.DEPTH_BUFFER_BIT`.
4. `Stencil` is set to `WebGL2RenderingContext.STENCIL_BUFFER_BIT`.
5. `ColorAndDepth` is calculated by bitwise ORing `COLOR_BUFFER_BIT` and `DEPTH_BUFFER_BIT`.

## Changing it
### Adding a new buffer clear option
1. Add a new member to the `ClearMask` enum.
2. Assign the appropriate WebGL constant (e.g., `WebGL2RenderingContext.STENCIL_BUFFER_BIT`) to the new member.
3. Ensure any calling code that relies on this mask is updated to use the new member.

## Contracts & pitfalls
- The values in `ClearMask` are directly dependent on the constants provided by `WebGL2RenderingContext`.
- Combining masks using bitwise OR (`|`) must be done correctly to avoid unintended buffer clearing.

## Configuration
No configuration.
