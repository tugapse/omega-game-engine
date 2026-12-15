# BlendingMode (`src/interfaces/blend-mode.ts`)

This file defines the `BlendingMode` interface, which specifies the source and destination factors required for rendering blending operations.

## Look here to
- What structure must a blending mode object adhere to?
- Where are the allowed values for blending factors defined?
- How do I define a new blending operation configuration?

## Not here
- The specific implementation of the blending logic: this file only defines the structure.
- The definitions of `BlendingSourceFactor` or `BlendingDestinationFactor`: these are in [enums/gl/blend.enum.md](/enums/gl/blend.enum.md).

## How it works
Definitions only: no runtime flow. This file defines the `BlendingMode` interface, which requires `sourcefactor` (of type `BlendingSourceFactor`) and `destfactor` (of type `BlendingDestinationFactor`).

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The `sourcefactor` must conform to the types defined in [enums/gl/blend.enum.md](/enums/gl/blend.enum.md).
- The `destfactor` must conform to the types defined in [enums/gl/blend.enum.md](/enums/gl/blend.enum.md).

## Configuration
No configuration.
