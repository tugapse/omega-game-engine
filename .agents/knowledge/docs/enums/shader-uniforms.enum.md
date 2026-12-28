# ShaderUniformsEnum (`src/enums/shader-uniforms.enum.ts`)

This file defines a comprehensive enumeration of string constants representing uniform variable names used to link JavaScript application data to GLSL shader programs.

## Look here to
- Find the exact string name for the MVP matrix uniform in shaders.
- Determine the uniform names for all light properties (directional, point, spot).
- Identify the specific attribute names used for vertex data like `a_position` or `a_normal`.
- Check the uniform names controlling fog parameters like `u_fogDensity` or `u_fogColor`.
- Locate the constants governing skybox features like `u_sunDirection` or `u_cloudSpeed`.
- See the uniform names for shadow mapping controls, such as `u_useShadows`.

## Not here
- The logic for how these uniforms are actually passed to the GPU.
- The GLSL shader code that consumes these uniform names.
- The definition or usage of the matrices (e.g., how `U_MVP_MATRIX` is calculated).

## How it works
Definitions only: no runtime flow. This file defines a single enumeration, `ShaderUniformsEnum`, which maps descriptive keys (e.g., `U_TIME`) to concrete GLSL uniform string identifiers (e.g., `"u_time"`).

## Changing it
### Adding a new shader uniform
1. Add a new member to `ShaderUniformsEnum` with a descriptive key (e.g., `U_NEW_PARAM`).
2. Assign the desired GLSL uniform string value to this new member.
3. Update the corresponding GLSL shader file to declare and use this new uniform.

### Modifying an existing uniform name
1. Change the string value associated with an existing member in `ShaderUniformsEnum`.
2. Ensure all consuming GLSL shader files are updated to match the new string identifier.

## Contracts & pitfalls
- The string values defined here must exactly match the uniform names declared in the associated GLSL shader files.
- Changes to these strings require corresponding updates in all shader code that reads them.
- The enumeration mixes uniform names (prefixed with `U_`) and attribute names (prefixed with `A_`).

## Configuration
No configuration.
