# Blend Enum (`enums/gl/blend.enum.ts`)

This file defines TypeScript enums that map to WebGL rendering context constants for controlling source and destination blending factors.

## Look here to
- How to use standard WebGL blending factors in rendering calls.
- What the specific numeric values for `SRC_ALPHA` or `ONE` are in the context of blending.
- Where to find the constants for blending source and destination factors.

## Not here
- The actual implementation of WebGL rendering context calls.
- Logic for applying blending modes during a render pass.

## How it works
Definitions only: no runtime flow. This file exports two enums, `BlendingSourceFactor` and `BlendingDestinationFactor`, which wrap constants from `WebGL2RenderingContext`.

### BlendingSourceFactor
Defines factors used for the source color in blending operations.

### BlendingDestinationFactor
Defines factors used for the destination color in blending operations.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The values exported must correspond exactly to the constants exposed by `WebGL2RenderingContext`.

## Configuration
No configuration.
