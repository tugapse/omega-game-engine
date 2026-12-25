# CubeFilter (`src/reflections/cube-filter.ts`)

This class manages the process of blurring captured cubemaps across multiple roughness levels using a fullscreen rendering program.

## Look here to
- How to calculate the roughness value for a specific blur level.
- Where to draw a single level of a target cubemap from a source cubemap.
- How to initialize or dispose of the rendering program used for filtering.

## Not here
- The definition of a `CubeTarget` or its face binding methods ([./cube-target.md]).
- The specific camera view matrices for each face ([./cube-views.md]).
- The implementation details of the fullscreen rendering pipeline ([core/render/fullscreen-program.md]).

## How it works
### Drawing one level of a cubemap
1. The `draw` method is called with source (`from`), target (`to`), and `level`.
2. It ensures the `FullscreenProgram` is initialized, using `ShaderSources.frag.cube_filter`.
3. It binds the source cubemap (`from.texture`) to texture unit 0.
4. It calculates the roughness using `CubeFilter.roughnessOf(level, to.levels)`.
5. It iterates from `face = 0` to `FACE_COUNT - 1`:
    a. `to.bindFace(face, level)` sets up the target face for writing.
    b. The face's world matrix (`CubeViews.toWorld(face)`) is passed to the shader.
    c. `program.draw()` executes the rendering pass for that face.
6. The source texture binding is cleared.

## Changing it
### Adjusting roughness calculation
1. Modify the static method `CubeFilter.roughnessOf(level: number, levels: number)` in `src/reflections/cube-filter.ts`.
2. This directly affects the `u_roughness` uniform passed to the shader during `draw`.

### Changing the rendering pipeline
1. If the shader logic needs updating, modify the fragment shader referenced in `ShaderSources.frag.cube_filter` ([shaders/shader-sources.md]).
2. Ensure the `FullscreenProgram` initialization in `src/reflections/cube-filter.ts` correctly references the updated shader.

## Contracts & pitfalls
- The `draw` method assumes blending and depth testing are disabled for the rendering context (`this.gl`).
- The `draw` method relies on `from.size` being correct for setting the `u_sourceSize` uniform.
- The `CubeFilter` must be disposed of via `dispose()` to release the `FullscreenProgram` resources.

## Configuration
No configuration.
