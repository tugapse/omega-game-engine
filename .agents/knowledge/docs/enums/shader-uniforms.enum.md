# ShaderUniformsEnum (`enums/shader-uniforms.enum.ts`)

This file defines a comprehensive enumeration of string constants used to map JavaScript variables to specific uniform variables within GLSL shaders.

## Look here to
- find the exact string name for the MVP matrix uniform in shaders
- check the available uniform names for lighting parameters like `U_AMBIENT_LIGHT`
- determine the attribute names used for vertex data like `A_POSITION` or `A_NORMAL`
- see the constants controlling fog properties such as `U_FOG_DENSITY`
- locate the uniform names for skybox elements like `U_SUN_DIRECTION` or `U_MOON_COLOR`

## Not here
- The actual implementation or usage of these uniform names in rendering logic
- Definitions of the GLSL shader programs themselves
- Logic for setting or updating these uniform values

## How it works
Definitions only: no runtime flow. This file defines a set of named string constants (`ShaderUniformsEnum`) that act as a centralized dictionary for shader uniform names, categorized by function (General, Lighting, Shadow Mapping, Fog, Skybox).

### General Uniforms
The enum provides constants like `U_TIME` and `U_SCREEN_RESOLUTION` which map to specific GLSL uniform names.

### Lighting Uniforms
Constants define parameters for various light sources, including `U_NUM_DIRECTIONAL_LIGHTS` and specific arrays for point and spot light properties.

### Shadow Mapping Uniforms
Constants like `U_USE_SHADOWS` and `U_SHADOW_MAP_SIZE` control shadow rendering features.

### Fog Uniforms
Constants such as `U_FOG_ENABLED` and `U_FOG_COLOR` control fog rendering parameters.

### Skybox / Sun Uniforms
A large set of constants defines parameters for atmospheric effects, including `U_SUN_DIRECTION` and `U_CLOUD_SPEED`.

## Changing it
### Adding a new shader uniform
1. Define a new constant within `ShaderUniformsEnum` with a descriptive name (e.g., `U_NEW_PARAM`).
2. Assign the exact target GLSL uniform string to this new constant.
3. Update the corresponding shader program to accept this new uniform.
4. Update the rendering code that reads this enum to pass the new value.

## Contracts & pitfalls
- The string values assigned to the enum members *must* exactly match the uniform names declared in the target GLSL shaders.
- Changes to these strings will break shader binding unless the corresponding shader code is updated simultaneously.
- The enum mixes both uniform names (e.g., `U_TIME`) and attribute names (e.g., `A_POSITION`).

## Configuration
No configuration.
