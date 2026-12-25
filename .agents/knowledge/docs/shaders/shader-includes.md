# Shader Includes (`src/shaders/shader-includes.ts`)

This file defines a map of GLSL function includes and provides a utility to substitute these includes into a shader source string.

## Look here to
- How do I inject a specific GLSL function (like fog or lighting) into a shader source?
- Where are the definitions for `@INCLUDE_GRAPH_LIGHTING` located?
- How is the `withIncludes` function used to process a shader string?
- Which specific shader functions are available for inclusion (e.g., `@INCLUDE_SKY_ATMOSPHERE_FUNC`)?

## Not here
- The actual GLSL code for the included functions: these are sourced from `src/shaders/shader-sources.ts`.
- The pre-compiled shader assets: these are referenced via `src/shaders/embedded-shaders.ts`.

## How it works
### Processing a Shader Source
1. The `withIncludes` function iterates over every entry in the `SHADER_INCLUDES` map.
2. For each key (e.g., `'@INCLUDE_FOG_FUNC'`), it checks if the input `source` string contains that key.
3. If found, the key is replaced in the `source` string with the corresponding value retrieved from `EMBEDDED_SHADERS[uri]`.
4. The modified source string is returned.

## Changing it
### Adding a new shader include
1. Define the new GLSL function in `src/shaders/shader-sources.ts` and ensure it is exported.
2. Add a new entry to the `SHADER_INCLUDES` object in `src/shaders/shader-includes.ts`, mapping a unique string key to the function reference from `ShaderSources.frag`.
3. Ensure the corresponding function is available in `src/shaders/embedded-shaders.ts` if it needs to be embedded.

## Contracts & pitfalls
- The replacement logic relies on the input `source` string containing the exact string key (e.g., `'@INCLUDE_FOG_FUNC'`) for substitution to occur.
- The replacement uses `replaceAll`, meaning if two different include keys map to the same URI, the substitution logic handles it by using the first match found in the iteration order.
- The order of includes in `SHADER_INCLUDES` does not dictate the order of substitution, but the replacement logic iterates over the object entries.

## Configuration
No configuration.
