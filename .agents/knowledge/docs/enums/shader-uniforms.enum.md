# ShaderUniformsEnum (`enums/shader-uniforms.enum.ts`)

This file defines a comprehensive enumeration of string constants used to map JavaScript variables to specific uniform variables within GLSL shaders.

## Look here to
- find the correct string name for the MVP matrix uniform in shaders
- determine the uniform name for the screen resolution input
- check the attribute name used for vertex positions (A_POSITION)
- locate the uniform controlling shadow map strength (U_SHADOW_STRENGTH)
- see the specific uniform names for directional light properties
- find the uniform keys related to fog density and color
- identify all available attribute names for vertex data like tangents or colors

## Not here
- shader compilation or rendering logic: handled by other components.
- specific values or default states for these uniforms: these are just identifiers.

## How it works
Definitions only: no runtime flow. This file defines a static set of string constants (`ShaderUniformsEnum`) that act as keys to communicate data between the application logic and the shader programs.

## Changing it
### Adding a new shader uniform
1. Add a new entry to `ShaderUniformsEnum` with a descriptive name (e.g., `U_NEW_PARAM`).
2. Assign the corresponding GLSL uniform string name (e.g., `"u_newParam"`) as its value.
3. Update the shader code that consumes this uniform to expect the new variable.

### Changing an existing uniform name
1. Locate the existing enum member in `ShaderUniformsEnum`.
2. Change the string value associated with the enum member to the new required GLSL name.
3. Update all calling code that references this enum member to ensure consistency.

## Contracts & pitfalls
- The string values defined here *must* exactly match the uniform names declared in the GLSL shader source code.
- Attribute names (e.g., `A_POSITION`, `A_NORMAL`) must match the vertex buffer layout expected by the rendering pipeline.
- Array uniforms (e.g., `U_DIRECTIONAL_LIGHT_DIRECTIONS`) rely on specific indexing (`[0]`) which implies the system expects at least one element to be present when accessing that specific key.

## Configuration
No configuration.
