# Blend Enumerations (`enums/gl/blend.enum.ts`)

This file defines the numerical constants for source and destination blending factors used when configuring WebGL rendering contexts.

## Look here to
- Find the numerical representation for `SRC_ALPHA` and `ONE` factors for the source color.
- Determine the available blending factors for the destination color, such as `ONE_MINUS_SRC_ALPHA`.
- Access the specific WebGL constants used for blending factors.

## Not here
- WebGL context initialization or usage: Handled by rendering context setup code.
- Blending logic execution: Handled by the WebGL rendering pipeline itself.

## How it works
Definitions only: no runtime flow. This file exports two enums, `BlendingSourceFactor` and `BlendingDestinationFactor`, which map specific blending factor names to their corresponding numerical values from `WebGL2RenderingContext`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The values exported must correspond exactly to the constants exposed by `WebGL2RenderingContext`.
- Changing these values will alter the specific blending behavior in the WebGL pipeline.

## Configuration
No configuration.
