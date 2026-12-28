# ShaderSources (`src/shaders/shader-sources.ts`)

This file centralizes static mappings for relative asset paths to various fragment and vertex shader files used throughout the engine.

## Look here to
- find the path for the 'entity_picker' fragment shader
- determine the correct vertex shader path for a 'handle'
- see which shader is used for 'default_lit' rendering
- locate the path for the 'bloom_down' post-processing shader
- check the asset path for the 'sky_atmosphere' shader
- identify the shader used for 'water' rendering

## Not here
- Shader loading or compilation logic: Handled elsewhere in the engine.
- Shader program execution: Managed by the rendering pipeline.
- Specific shader uniform definitions: These are defined within the individual shader files referenced here.

## How it works
### Accessing Fragment Shader Paths
1. Access the static `ShaderSources.frag` object.
2. Use a string key (e.g., 'entity_picker') to retrieve the corresponding relative asset path string.

### Accessing Vertex Shader Paths
1. Access the static `ShaderSources.vertex` object.
2. Use a string key (e.g., 'handle') to retrieve the corresponding relative asset path string.

## Changing it
### Adding a new fragment shader type
1. Add a new key-value pair to `ShaderSources.frag`.
2. Ensure the provided path points to a valid `.frag` or `.glsl` file in the assets directory.

### Adding a new vertex shader type
1. Add a new key-value pair to `ShaderSources.vertex`.
2. Ensure the provided path points to a valid `.vert` or `.glsl` file in the assets directory.

## Contracts & pitfalls
- The keys used in `ShaderSources.frag` and `ShaderSources.vertex` must match the identifiers used by rendering components.
- All paths are relative to the asset root and must be correct for the engine to load the shaders.
- The file uses `/* eslint-disable */` and `@ts-nocheck`, indicating that static analysis checks are intentionally bypassed for this file.

## Configuration
No configuration.
