# BlendingMode (`src/interfaces/blend-mode.ts`)

This file defines the `BlendingMode` interface, which specifies the source and destination factors used in blending operations.

## Look here to
- What structure must be used to define a blending operation?
- Where is the definition for `BlendingSourceFactor` located?
- How are `BlendingDestinationFactor` values accessed?

## Not here
- The specific implementation details of blending logic: found in consuming modules.
- The definition of the blending factors themselves: see [enums/gl/blend.enum.md](/enums/gl/blend.enum.md).

## How it works
Definitions only: no runtime flow. This file defines the `BlendingMode` interface, which requires `sourcefactor` (of type `BlendingSourceFactor`) and `destfactor` (of type `BlendingDestinationFactor`).

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The `sourcefactor` must conform to the types defined in `BlendingSourceFactor`.
- The `destfactor` must conform to the types defined in `BlendingDestinationFactor`.

## Configuration
No configuration.
