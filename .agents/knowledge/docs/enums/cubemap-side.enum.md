# CubeMapSide (`enums/cubemap-side.enum.ts`)

This file defines the enumeration representing the six faces of a cube map texture, mapping them to specific indices used by WebGL.

## Look here to
- What are the specific indices corresponding to the cube map faces (e.g., RIGHT, LEFT)?
- How are the cube map faces ordered according to WebGL standards?
- Where can I find the constant for the positive X face?

## Not here
No relevant external dependencies or flows are defined in this file.

## How it works
Definitions only: no runtime flow. This file defines the `CubeMapSide` enum, which maps named faces (RIGHT, LEFT, TOP, BOTTOM, FRONT, BACK) to integer values 0 through 5, following WebGL's texture face ordering.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The integer values (0-5) must correspond exactly to the order specified by WebGL constants like `gl.TEXTURE_CUBE_MAP_POSITIVE_X`. Changing this order will break rendering logic relying on these indices.

## Configuration
No configuration.
