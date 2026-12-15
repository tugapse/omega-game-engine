# ShaderSources (`shaders/shader-sources.ts`)

This file provides static, centralized mappings of named shader types to their corresponding relative asset file paths for both fragment and vertex shaders.

## Look here to
- Find the asset path for the 'entity_picker' fragment shader.
- Determine the correct vertex shader path for a 'skybox'.
- See all available fragment shader names and their associated paths.
- Locate the path for the 'default_lit' fragment shader.

## Not here
- Shader compilation or loading logic: Handled elsewhere in the engine.
- Shader usage within rendering pipelines: Defined in components like [engine.md](/engine.md).

## How it works
Definitions only: no runtime flow. This class defines two static, read-only objects, `frag` and `vertex`, which map string identifiers to file paths.

## Changing it
### Adding a new fragment shader type
1. Add a new key-value pair to the `ShaderSources.frag` object.
2. Ensure the corresponding shader file exists at the specified relative path in the asset directory.

### Adding a new vertex shader type
1. Add a new key-value pair to the `ShaderSources.vertex` object.
2. Ensure the corresponding shader file exists at the specified relative path in the asset directory.

## Contracts & pitfalls
- The paths listed are relative to the asset root and must be correct for the engine to load the shaders.
- The keys used (e.g., 'entity', 'handle') must match the identifiers used by rendering systems that consume these paths.

## Configuration
No configuration.
