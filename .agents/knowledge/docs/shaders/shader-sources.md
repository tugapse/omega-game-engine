# ShaderSources (`src/shaders/shader-sources.ts`)

This file serves as a static registry containing predefined file paths for various fragment and vertex shader assets used throughout the application.

## Look here to
- update the file path for the `entity_picker` fragment shader
- add a new standard fragment shader type (e.g., a new post-processing effect)
- change the default vertex shader used for general rendering
- find the path for the `skybox` vertex shader

## Not here
- shader compilation or loading logic: This file only holds the paths.
- Shader usage within rendering pipelines: This is handled elsewhere.

## How it works
Definitions only: no runtime flow. The `ShaderSources` class exposes two static read-only objects, `frag` and `vertex`, which map descriptive keys to specific asset file paths.

## Changing it
### Adding a new fragment shader type
1. Add a new key-value pair to the `ShaderSources.frag` object.
2. Ensure the corresponding shader file exists at the specified path.

### Changing an existing shader path
1. Locate the relevant key in `ShaderSources.frag` or `ShaderSources.vertex`.
2. Update the string value to point to the new asset location.

## Contracts & pitfalls
- The keys used in `frag` and `vertex` must match the expected identifiers used by shader loading systems elsewhere in the codebase.
- The paths stored must be correct relative to the asset root expected by the rendering engine.

## Configuration
No configuration.
