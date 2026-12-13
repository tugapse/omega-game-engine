# CullFace (`enums/gl/cull-face.enum.ts`)

This file defines an enumeration mapping standard WebGL2 rendering context constants to specific face culling modes.

## Look here to
- How do I reference the standard WebGL2 FRONT face culling mode?
- What are the defined constants for BACK and NONE face culling?
- Where is the mapping between the enum and `WebGL2RenderingContext` defined?

## Not here
- Rendering pipeline execution logic: This file only defines constants.
- WebGL context initialization: This file relies on the existence of `WebGL2RenderingContext`.

## How it works
Definitions only: no runtime flow. This file defines the `CullFace` enum, which maps its members (`FRONT`, `BACK`, `NONE`) directly to the corresponding constants found within `WebGL2RenderingContext`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The enum values are strictly bound to the constants exposed by `WebGL2RenderingContext`. Changing these values requires understanding the underlying WebGL2 specification.

## Configuration
No configuration.
