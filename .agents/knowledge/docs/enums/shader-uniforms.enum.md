# ShaderUniformsEnum (`src/enums/shader-uniforms.enum.ts`)

This file defines a comprehensive enumeration of string constants that map JavaScript variables to specific uniform names used within GLSL shaders for rendering features like lighting, texturing, and atmospheric effects.

## Look here to
- find the exact GLSL uniform name for the MVP matrix
- determine the string key for enabling or disabling shadows
- locate the attribute name used for vertex position data
- see which uniforms control fog density and color
- check the specific uniform keys related to point light positions and colors

## Not here
- The implementation logic for how these uniforms are actually passed to the GPU.
- The definitions of the shader programs themselves.
- The logic for calculating values like `U_MVP_MATRIX`.

## How it works
Definitions only: no runtime flow. This file defines a collection of constant strings that serve as keys to link application state variables to shader uniforms.

## Changing it
### Adding a new rendering uniform
1. Add a new member to `ShaderUniformsEnum` with a descriptive name (e.g., `U_NEW_FEATURE`).
2. Assign it a unique string value that matches the required GLSL uniform name (e.g., `"u_newFeature"`).
3. Update any code that consumes this enum to use the new constant.

## Contracts & pitfalls
- The string values defined here must exactly match the uniform names declared in the corresponding GLSL shader code.
- Mixing up attribute names (prefixed with `A_`) and uniform names (prefixed with `U_`) will cause rendering failures.
- Changes to light array indexing (e.g., moving from `[0]` to `[1]`) require updating all related uniform keys (e.g., `U_DIRECTIONAL_LIGHT_DIRECTIONS` to `U_DIRECTIONAL_LIGHT_DIRECTIONS[1]`).

## Configuration
No configuration.
