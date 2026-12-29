# ShaderSources (`src/shaders/shader-sources.ts`)

This file centralizes static mappings that link abstract shader names (e.g., 'entity') to their concrete relative asset paths for both fragment and vertex shaders.

## Look here to
- find the file path for a specific fragment shader like 'entity_picker'
- locate the correct vertex shader path for a 'handle' component
- see all available shader assets categorized by type (frag/vert)
- determine the path for post-processing effects like 'fxaa'
- identify the shader used for rendering the 'skybox'

## Not here
- The actual shader logic or implementation details (these are external assets).
- How these shader paths are loaded or used by the rendering pipeline (e.g., in [engine.md](/engine.md)).
- Specific configuration for shader compilation or linking.

## How it works
### Accessing Fragment Shader Paths
1. Access the `ShaderSources.frag` static object.
2. Use a shader name key (e.g., 'default_lit') to retrieve the corresponding relative asset path string.

### Accessing Vertex Shader Paths
1. Access the `ShaderSources.vertex` static object.
2. Use a shader name key (e.g., 'entity') to retrieve the corresponding relative asset path string.

## Changing it
### Adding a new fragment shader
1. Define a new key-value pair in `ShaderSources.frag`, mapping a descriptive name to the new shader's relative path.
2. Ensure the asset path points to the correct file location.

### Adding a new vertex shader
1. Define a new key-value pair in `ShaderSources.vertex`, mapping a descriptive name to the new shader's relative path.
2. Ensure the asset path points to the correct file location.

## Contracts & pitfalls
- The paths listed are relative to the asset root and must be correct for the rendering system to load the shaders.
- The keys used (e.g., 'sky_atmosphere', 'occlusion') are the identifiers used by other systems to request the shader.
- The file uses `/* eslint-disable */` and `@ts-nocheck`, indicating that type safety checks are intentionally bypassed for this static mapping structure.

## Configuration
No configuration.
