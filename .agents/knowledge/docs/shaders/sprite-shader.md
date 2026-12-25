# SpriteShader (`src/shaders/sprite-shader.ts`)

This file defines the `SpriteShader`, which extends `UnlitShader` to handle rendering sprites, tilemaps, and sprite shapes, managing lighting state and optional edge textures.

## Look here to
- How to enable or disable lighting for a sprite using the `lit` property?
- Where to set the edge texture for a sprite shape using `edgeTex`?
- How to configure the shader to use 2D shadows by checking `Shadows2DState`?
- What is the specific shader source URI used for this sprite shader?

## Not here
- The definition of the base `UnlitShader` class or its methods ([materials/unlit-material.md](/materials/unlit-material.md)).
- The implementation details of texture loading or fallback textures ([core/render/fallback-textures.md](/core/render/fallback-textures.md)).
- The specific structure of the 2D shadow state ([sprites/shadows-2d/shadows-2d-state.md](/sprites/shadows-2d/shadows-2d-state.md)).

## How it works
### Instantiating SpriteShader
1. `SpriteShader.instanciate` is called to create a new instance, passing the WebGL2RenderingContext and `UnlitMaterial`.
2. The constructor sets `this.fragUri` to `ShaderSources.frag.sprite` and registers 'lit' and 'edgeTex' to be ignored during serialization.

### Loading Shader Data
1. `loadDataIntoShader` is called, which first calls `super.loadDataIntoShader()`.
2. The `u_lit` uniform is set based on `this.lit`.
3. It checks if `this.edgeTex` is loaded; if so, `u_hasEdge` is set to 1, otherwise 0.
4. `loadShadows2D()` is called to configure shadow uniforms.
5. The code checks for the `u_edgeTex` uniform location, activates texture unit 1, and binds `this.edgeTex` or a fallback texture from `FallbackTextures`.

### Loading 2D Shadows
1. `loadShadows2D` checks if `this.lit` is true AND `Shadows2DState.on` is true AND `Shadows2DState.texture` exists. If not, it exits early.
2. If shadows are active, it sets `u_shadow2DOn` to 1.
3. It retrieves the `u_shadow2D` uniform location, activates texture unit `SHADOWS_2D_UNIT`, and binds `Shadows2DState.texture` to it.
4. It sets the `u_shadow2DArea` uniform using the area data from `Shadows2DState.area`.
5. It sets the `u_pointShadow2D` and `u_spotShadow2D` uniforms using data from `Shadows2DState.point` and `Shadows2DState.spot` if the respective uniforms exist.

## Changing it
### Modifying Shadow Texture Unit
1. Change the value of `SHADOWS_2D_UNIT` in `../sprites/shadows-2d/shadows-2d-state.ts` if the texture unit needs to change.
2. Update the `gl.activeTexture` call within `loadShadows2D` to reflect the new unit.

### Changing Edge Texture Fallback
1. Modify the logic in `loadDataIntoShader` to use a different fallback texture source instead of `FallbackTextures.get(this.gl, 'white')`.

## Contracts & pitfalls
- The `u_edgeTex` uniform is always bound to texture unit 1 when `loadDataIntoShader` runs, even if `edgeTex` is null (it binds a fallback).
- The `loadShadows2D` logic relies on `Shadows2DState.texture` being correctly populated and available when `this.lit` is true.
- The `_serializationIgnoreKeys` list must be updated if new properties are added that should not be serialized.

## Configuration
No configuration.
