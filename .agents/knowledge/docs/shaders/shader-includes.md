# Shader Includes (`src/shaders/shader-includes.ts`)

This file acts as a central registry mapping symbolic include names used in shaders to the actual GLSL function source code strings. It provides a utility to substitute these includes into a base shader source string.

## Look here to
- find the concrete GLSL function source code for a specific shader include, like `@INCLUDE_FOG_FUNC`
- determine the correct order of dependency for sky functions (e.g., when to include `@INCLUDE_SKY_AIR_FUNC`)
- see how a raw shader source string is processed to incorporate shared functions
- locate the mapping between symbolic includes and their corresponding GLSL implementations

## Not here
- the definition of the embedded shaders themselves ([./embedded-shaders.ts](/src/shaders/embedded-shaders.md)).
- the definition of the shader source structures ([./shader-sources.ts](/src/shaders/shader-sources.md)).

## How it works
### Substituting shader includes
1. The `withIncludes` function iterates over every entry in the `SHADER_INCLUDES` object.
2. For each `[line, uri]` pair, it checks if the input `source` string contains the symbolic `line` (e.g., `'@INCLUDE_FOG_FUNC'`).
3. If found, it replaces the symbolic `line` in the `source` with the actual GLSL code retrieved from `EMBEDDED_SHADERS[uri]`.
4. The modified `source` string is returned.

## Changing it
### Adding a new shader include
1. Define the new GLSL function source code in `src/shaders/shader-sources.ts` (or wherever it is defined).
2. Add a new entry to the `SHADER_INCLUDES` object in this file, mapping a new symbolic name (e.g., `'@INCLUDE_NEW_FUNC'`) to the corresponding `ShaderSources.frag.new_func`.
3. Update any shader source files that need to use this new include to reference the new symbolic name.

## Contracts & pitfalls
- The replacement logic in `withIncludes` relies on `source.includes(line)` matching the exact symbolic string.
- The replacement uses `replaceAll`, which is used to handle cases where two different parts might share the same URI, though the current implementation suggests a direct string replacement based on the symbolic name.
- The order of inclusion in `SHADER_INCLUDES` is not guaranteed to affect runtime behavior, but the comments indicate intended dependency ordering for certain sky functions.

## Configuration
No configuration.
