# GraphBinding (`src/shader-graph/graph-binding.ts`)

This file manages the binding of properties, textures, and global values from a `CompiledShaderGraph` to a `Shader` during a draw call, handling asynchronous loading for textures and cubemaps.

## Look here to
- How to pass graph properties (textures, cubemaps, numbers) to a `Shader` during rendering.
- Where to find the logic for calculating the `valuesKey` used for caching material states.
- How to implement custom loading logic for textures or cubemaps when a property is referenced.
- What the `graphTime()` function calculates for time-based uniforms.

## Not here
- The definition of the graph structure itself: found in `CompiledShaderGraph` and `GraphProperty`.
- The low-level WebGL context management: handled by the `gl` parameter passed to `GraphBinding`.
- The specific implementation of texture loading: handled by `Texture.load()` and `Resources.for(this.gl).getTexture()`.
- The definition of scene copy units: referenced from `[core/render/scene-copy.ts](/core/render/scene-copy.md)`.

## How it works
### Applying Graph Properties to Shader
1. `GraphBinding.apply` is called, receiving a `Shader` and `GraphMaterial`.
2. `shader.setFloat('u_time', graphTime())` sets the time uniform.
3. The code iterates over `this.graph.inputs` to set vertex color/UV2 flags if applicable.
4. If `this.graph.readsScene` is true, uniforms related to scene color, depth, and mirror steps are set using constants from `[core/render/scene-copy.ts](/core/render/scene-copy.md)` and `[core/render/engine-quality.ts](/core/render/engine-quality.md)`.
5. The code iterates over `this.graph.properties`:
    - If `property.type === 'texture'`, `bindTexture` is called.
    - If `property.type === 'cubemap'`, `bindCubemap` is called.
    - Otherwise, `sendNumbers` is called to send numerical uniforms.
6. The code iterates over `this.graph.globals` and calls `sendNumbers` after retrieving the value via `globalValue`.
7. Finally, `this.gl.activeTexture(this.gl.TEXTURE0)` is called.

### Calculating Material State Key
1. `GraphBinding.valuesKey` is called, taking a `GraphMaterial`.
2. It maps over `this.graph.properties`:
    - For textures, it uses the material's texture UUID or an empty string.
    - For cubemaps, it calls `GraphBinding.cubemapKey` using the material's cubemap or the property's default URI.
    - For other types, it joins the material's numerical values.
3. It appends the joined values of all graph globals (derived via `globalValue`).
4. All parts are joined by ';'.

### Loading Cubemaps
1. `GraphBinding.cubeOf` is called when a cubemap property needs binding.
2. It checks `this.cubes` map for the URI. If absent, it sets the entry to `null` and initiates an asynchronous load via `Resources.for(this.gl).getCubemapFile(uri)`.
3. It returns the stored texture or `null` if loading is in progress.

### Preparing Textures
1. `GraphBinding.ready` is called when a texture is needed.
2. If the texture is not loaded (`!texture.isImageLoaded`), it calls `texture.setGL(this.gl)` and initiates `texture.load()`, returning `null` immediately.
3. If the texture is loaded, it is returned.

## Changing it
### Modifying how scene data is passed to the shader
1. Update the logic inside `GraphBinding.apply` where `this.graph.readsScene` is checked.
2. If changing the required uniform names, update the corresponding `SCENE_COPY_UNITS` constants in `[core/render/scene-copy.ts](/core/render/scene-copy.ts)`.
3. Ensure the `Shader` object passed to `apply` has the expected uniform locations set up.

### Changing the cubemap versioning logic
1. Modify the static method `GraphBinding.cubemapKey` in `src/shader-graph/graph-binding.ts`.
2. If the versioning scheme changes, update how `CubemapVersions.of(uri)` is called or how the URI is formatted.

## Contracts & pitfalls
- `GraphBinding.apply` assumes that if `this.graph.readsScene` is true, the necessary uniforms (`u_sceneColor`, etc.) are available on the provided `Shader` object.
- `GraphBinding.ready` returns `null` if a texture is not yet loaded, which is expected behavior for asynchronous loading during a draw cycle.
- `GraphBinding.cubeOf` relies on `Resources.for(this.gl).getCubemapFile(uri)` resolving correctly; failure logs to console but does not halt rendering.
- The `valuesKey` relies on `GraphMaterial.textures[p.name]` and `GraphMaterial.cubemaps[p.name]` existing or having defined defaults for consistent key generation.

## Configuration
No configuration.
