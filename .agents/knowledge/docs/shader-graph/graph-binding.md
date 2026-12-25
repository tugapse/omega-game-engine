# GraphBinding (`src/shader-graph/graph-binding.ts`)

This file manages the binding of properties—both numerical uniforms and textures—from a compiled shader graph to a specific shader instance during rendering.

## Look here to
- how to pass the current time into the shader graph uniforms
- what values are used for scene color, depth, and mirror steps when `graph.readsScene` is true
- how to ensure a texture is available (loaded or falling back) before rendering
- how to retrieve the default texture associated with a graph property uniform
- how to send numerical properties (float, vec2, vec3, vec4) to the shader

## Not here
- the definition of the compiled shader graph structure itself ([shader-graph/compiled-shader-graph.md]).
- the logic for loading textures from URIs ([core/resources/resources.md]).
- the definition of the shader program or its state ([shaders/shader.md]).

## How it works
### Applying Graph Properties for a Draw
1. `GraphBinding.apply` is called, receiving a `Shader` and `GraphMaterial`.
2. `shader.setFloat('u_time', graphTime())` sets the time uniform.
3. If `this.graph.readsScene` is true, scene-related uniforms (`u_sceneColor`, `u_sceneDepth`, `u_smallDepth`, `u_mirrorSteps`) are set using values from [core/render/scene-copy.ts] and [core/render/engine-quality.ts].
4. The code iterates over `this.graph.properties`:
    - If `property.type` is 'texture', `bindTexture` is called to handle texture binding.
    - Otherwise, `sendNumbers` is called to pass numerical data.
5. The code iterates over `this.graph.globals` (if present), calling `sendNumbers` after retrieving the global value via `globalValue`.
6. Finally, `this.gl.activeTexture(this.gl.TEXTURE0)` is called.

### Binding a Texture Property
1. `bindTexture` retrieves the texture unit index for the property's uniform.
2. It attempts to get the texture from the material (`material.textures[property.name]`) or the stored default (`this.defaultOf(property)`).
3. `ready` is called: if the texture is not loaded, it attempts to load it asynchronously and returns `null` immediately.
4. If a texture is successfully retrieved, it is bound to the active texture unit (`this.gl.TEXTURE0 + unit`).
5. If no texture is available, `FallbackTextures.get` is used to bind a fallback texture determined by `fallbackOf`.
6. The shader uniform is set to the texture unit index.

### Loading Default Textures
1. `defaultOf` checks if the default texture for a property uniform is already cached in `this.defaults`.
2. If not cached, it initiates an asynchronous load using `Resources.for(this.gl).getTexture(uri)` and stores the result in `this.defaults` upon completion.

## Changing it
### Changing Scene Uniforms
1. Modify the logic within `GraphBinding.apply` where `SCENE_COPY_UNITS` or `EngineQuality.mirrorSteps` are accessed to change the values sent to `u_sceneColor`, `u_sceneDepth`, etc.
2. Ensure that any changes to the required scene data are reflected in [core/render/scene-copy.ts] or [core/render/engine-quality.ts].

### Altering Texture Fallback Behavior
1. Modify the `fallbackOf` function to change which fallback texture is used based on `property.default`.
2. If a new fallback condition is needed, update the logic in `fallbackOf` and ensure the corresponding fallback texture exists in [core/render/fallback-textures.ts].

## Contracts & pitfalls
- The `graphTextureUnits` function must correctly map property uniforms to texture units for `GraphBinding` to function.
- `GraphBinding.apply` assumes that if `this.graph.readsScene` is true, the necessary scene data is available via [core/render/scene-copy.ts].
- `ready` returns `null` immediately if a texture is not loaded, meaning the rendering pipeline must handle the resulting fallback texture binding.
- The asynchronous loading in `defaultOf` relies on `Resources.for(this.gl).getTexture(uri)` successfully resolving or failing gracefully.

## Configuration
No configuration.
