# ShaderUniformsEnum (`enums/shader-uniforms.enum.ts`)

This file defines a comprehensive enumeration of string constants representing uniform variable names used to link JavaScript data to GLSL shader inputs.

## Look here to
- Find the exact string name for the MVP matrix uniform in shaders.
- Determine the correct uniform key for controlling shadow map strength.
- Identify the attribute name used for vertex position data in shaders.
- Locate the uniform controlling the color of the fog.
- See the available constants for different light types (directional, point, spot).

## Not here
- The actual implementation or usage of these uniform values in rendering logic.
- Definitions for matrices or vectors; this file only provides the string names for them.

## How it works
Definitions only: no runtime flow. This file exports the `ShaderUniformsEnum` which maps symbolic names (e.g., `U_TIME`) to concrete GLSL uniform strings (e.g., `"u_time"`).

## Changing it
### Adding a new shader uniform
1. Add a new member to `ShaderUniformsEnum` with a descriptive name (e.g., `U_NEW_PARAM`).
2. Assign the desired GLSL uniform string value to this new member.
3. Update any rendering code that consumes this enum to use the new constant.

## Contracts & pitfalls
- The string values defined here *must* exactly match the uniform names declared in the corresponding GLSL shader files.
- Attribute names like `A_POSITION` must match the vertex attribute layout expected by the rendering pipeline.
- Light array accessors (e.g., `U_DIRECTIONAL_LIGHT_DIRECTIONS`) assume a specific indexing pattern (`[0]`) which must be maintained if light counts change.

## Configuration
No configuration.
