# ICubemapSides (`src/interfaces/cubemap.ts`)

This interface defines the required structure for specifying texture paths for the six directional sides of a cubemap.

## Look here to
- What structure must be used when passing cubemap texture paths?
- How do I ensure all six sides (right, left, up, bottom, front, back) are present?
- Where is the contract for cubemap texture path definitions located?

## Not here
No relevant external dependencies or flows are defined in this file.

## How it works
Definitions only: no runtime flow. This file defines the `ICubemapSides` interface, which mandates six string properties corresponding to the six faces of a cubemap.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- Must always contain six string properties: `right`, `left`, `up`, `bottom`, `front`, and `back`.
- Any consumer of this interface must provide valid string paths for all six sides.

## Configuration
No configuration.
