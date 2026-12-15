# CubeMapSide (`enums/cubemap-side.enum.ts`)

This file defines the enumeration `CubeMapSide`, which maps integer values to the six faces of a cube map texture, corresponding to WebGL constants.

## Look here to
- What are the specific integer indices for the six faces of a cube map?
- How should I map a logical face name (like 'TOP') to its corresponding WebGL texture unit index?
- Where is the definitive list of cube map face ordering used in the rendering pipeline?

## Not here
- Rendering logic or texture binding: This enum only defines the sides, not how they are used in shaders or WebGL calls.
- Cube map generation or loading: This file only provides the side identifiers.

## How it works
Definitions only: no runtime flow. The enum defines six constant members: `RIGHT` (0), `LEFT` (1), `TOP` (2), `BOTTOM` (3), `FRONT` (4), and `BACK` (5).

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The integer values must strictly correspond to the order expected by WebGL constants (`gl.TEXTURE_CUBE_MAP_POSITIVE_X` onwards).
- Changing the order or values will break any rendering code relying on this specific mapping.

## Configuration
No configuration.
