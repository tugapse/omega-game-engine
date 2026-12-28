# SpriteShader (`src/shaders/sprite-shader.ts`)

This file defines the `SpriteShader`, which is an unlit material shader responsible for rendering sprites, tilemaps, and sprite shapes, handling both basic color/image rendering and optional edge texture rendering.

## Look here to
- How to enable or disable lighting for sprites using the `lit` property.
- Where to set the edge texture for a sprite shape using `edgeTex`.
- How to control the shadow rendering state for sprites via `loadShadows2D`.
- What the shader uses for its fragment and vertex sources.

## Not here
- The definition of the base unlit material: see [materials/unlit-material.md](/materials/unlit-material.md).
- The texture object structure: see [textures/texture.md](/textures/texture.md).
- The mechanism for providing fallback textures: see [core/render/fallback-textures.md](/core/render/fallback-textures.md).
- The state management for 2D shadows: see [sprites/shadows-2d/shadows-2d-state.md](/sprites/shadows-2d/shadows-2d-state.md).

## How it works
### Instantiating the Shader
1. `SpriteShader.instanciate` is called, which creates a new `SpriteShader` instance using the provided `WebGL2RenderingContext` and `UnlitMaterial`.
2. The constructor sets `this.fragUri` to `ShaderSources.frag.sprite` and pushes 'lit' and 'edgeTex' into `_serializationIgnoreKeys`.

### Loading Shader Data
1. `loadDataIntoShader` is called, which first calls `super.loadDataIntoShader()`.
2. The `u_lit` uniform is set based on the `this.lit` property (1 if true, 0 if false).
3. It checks if `this.edgeTex` is loaded; if so, it sets `u_hasEdge` to 1, otherwise 0.
4. `loadShadows2D()` is called to configure shadow uniforms.
5. The code then checks for the `u_edgeTex` uniform location. If found, it activates texture unit 1, binds the `edgeTex` (or a white fallback from [core/render/fallback-textures.md](/core/render/fallback-textures.md)), and sets the uniform to 1.

### Loading 2D Shadows
1. `loadShadows2D` checks if `this.lit` is true AND `Shadows2DState.on` is true AND `Shadows2DState.texture` exists. If not, it exits early.
2. If conditions are met, it sets `u_shadow2DOn` to 1.
3. It retrieves the `u_shadow2D` uniform. If present, it activates texture unit `SHADOWS_2D_UNIT` (which is 2) and binds `Shadows2DState.texture`.
4. It checks for `u_shadow2DArea` and sets the area coordinates using `gl.uniform4f`.
5. It checks for `u_pointShadow2D` and sets the point shadow vector using `gl.uniform1fv`.
6. It checks for `u_spotShadow2D` and sets the spot shadow vector using `gl.uniform1fv`.

## Changing it
### Modifying Shadow Unit
1. Change the constant `SHADOWS_2D_UNIT` in `src/shaders/sprite-shader.ts`.
2. Update any code that references this unit across the rendering pipeline to match the new value.

### Changing Edge Texture Fallback
1. Modify the call to `FallbackTextures.get` within `loadDataIntoShader` in `src/shaders/sprite-shader.ts`.
2. Ensure that the `FallbackTextures` implementation in [core/render/fallback-textures.md](/core/render/fallback-textures.md) supports the desired fallback texture type.

## Contracts & pitfalls
- The `u_edgeTex` uniform is always bound to texture unit 1 when `loadDataIntoShader` runs, even if `edgeTex` is null (it binds a fallback).
- Shadow rendering relies on `Shadows2DState.texture` being correctly populated and `Shadows2DState.on` being true for any uniforms to be set.
- The shader assumes that if `u_edgeTex` location exists, the rendering context has been set up to handle texture unit 1.

## Configuration
No configuration.
