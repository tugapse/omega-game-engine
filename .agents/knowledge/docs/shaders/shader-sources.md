# ShaderSources (`src/shaders/shader-sources.ts`)

This file centralizes static mappings that link abstract shader names (like 'entity' or 'skybox') to their specific relative asset file paths for fragment and vertex shaders.

## Look here to
- find the asset path for the 'entity' fragment shader
- determine the correct vertex shader path for the 'handle' component
- see all available fragment shader types for post-processing effects
- locate the file path for the 'skybox' vertex shader
- check the path for the 'default_lit' fragment shader

## Not here
- Shader compilation or loading logic: Handled elsewhere in the engine.
- Shader uniform or attribute definitions: These are defined within the shader files themselves.
- Runtime shader selection logic: This file only provides the paths; selection logic is external.

## How it works
### Static Path Definition
The class defines two static read-only objects: `frag` and `vertex`. These objects map string keys (shader identifiers) to string values (relative file paths). Accessing these properties directly provides the required path for a specific shader type.

## Changing it
### Adding a new fragment shader type
1. Add a new key-value pair to the `ShaderSources.frag` object.
2. Ensure the corresponding shader file exists at the specified relative path in the assets directory.
3. Update any code that consumes this map to use the new identifier.

### Adding a new vertex shader type
1. Add a new key-value pair to the `ShaderSources.vertex` object.
2. Ensure the corresponding shader file exists at the specified relative path in the assets directory.
3. Update any code that consumes this map to use the new identifier.

## Contracts & pitfalls
- The paths listed in `frag` and `vertex` are relative to the asset root and must be correct for the engine to load the shaders.
- The keys used in these maps are the canonical identifiers expected by the rendering pipeline.
- Modification of these paths requires corresponding asset files to exist in the specified locations.

## Configuration
No configuration.
