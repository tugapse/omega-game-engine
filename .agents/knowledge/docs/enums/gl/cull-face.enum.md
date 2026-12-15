# CullFace (`enums/gl/cull-face.enum.ts`)

This file defines an enumeration that maps logical face culling modes (FRONT, BACK, NONE) to the constants provided by the WebGL2RenderingContext.

## Look here to
- How do I reference the specific WebGL2RenderingContext constants for face culling?
- What are the valid face culling modes available in the rendering pipeline?
- Where is the mapping between logical cull modes and WebGL constants defined?

## Not here
- The actual WebGL rendering logic or context setup is not present here.
- Detailed descriptions of how `WebGL2RenderingContext` constants are used in shaders or buffers.

## How it works
Definitions only: no runtime flow. This file defines the `CullFace` enum, which holds three members: `FRONT`, `BACK`, and `NONE`, each directly mapping to a constant from `WebGL2RenderingContext`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The values assigned to `FRONT`, `BACK`, and `NONE` must correspond exactly to the constants exposed by `WebGL2RenderingContext` for correct WebGL behavior.

## Configuration
No configuration.
