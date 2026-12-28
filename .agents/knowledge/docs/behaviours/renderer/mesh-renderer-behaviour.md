# MeshRendererBehaviour (`behaviours/renderer/mesh-renderer-behaviour.ts`)

This file implements `MeshRendererBehaviour`, which handles the rendering of mesh-based objects, supporting features like normal maps, lighting, and shadow mapping, either from locally defined mesh data or from external model files.

## Look here to
- How do I configure if a mesh receives shadows in `MeshRendererBehaviour`?
- Where do I set the model file URI (`meshUri`) for a mesh loaded from an asset?
- How can I force a mesh to use its own data instead of loading from a model file?
- What is the flow for loading a mesh from a `ModelPartUri`?
- How are fog and cloud shadow uniforms set during the `draw()` call?

## Not here
- The definition of `RendererBehaviour` itself: see [behaviours/renderer/renderer-behaviour.md](/behaviours/renderer/renderer-behaviour.md).
- The structure of the model file URI: see [core/model/model-part-uri.md](/core/model/model-part-uri.md).
- The specific implementation of lighting or shaders: see [../../shaders/lit-shader.ts](/../../shaders/lit-shader.ts) (implied by `LitShader`).
- The definition of `SceneFog`: see [../../core/scene-fog.ts](/../../core/scene-fog.ts) (implied by `SceneFog`).

## How it works
### Initializing the Renderer
1. `MeshRendererBehaviour.instanciate` is called to create the instance, setting up the WebGL2RenderingContext (`_gl`).
2. The constructor sets `drawPrimitiveType` to `GLPrimitiveType.TRIANGLES` and registers `_meshLoading` for serialization ignore.
3. `initializeShader` runs: if `meshData` is not shared, it creates buffers for normal, tangent, and bitangent. If `meshUri` is set, it initiates `loadMesh()` to track loading state.

### Drawing the Mesh
1. The `draw()` method first checks if `this.mesh` and `this.shader` are ready.
2. If the shader is a `LitShader`, it sets uniforms for shadow reception (`u_receiveShadows`), shadow atlas mapping (`u_shadowAtlasMap`), and cloud shadows using `CloudShadows.of(this.fog)`.
3. It binds active reflection probes using `ActiveProbes.bind` if reflections are enabled.
4. It sets the view matrix from `Camera.mainCamera.viewMatrix`.
5. It sets fog uniforms (`u_fog_enabled`, `u_fog_sky`, `u_fogSun`, `u_fogAirTint`, etc.) based on `this.fog` state.
6. Finally, `setShaderVariables()` is called, followed by `super.draw()`.

### Loading Mesh from URI
1. `useMeshUri(uri)` sets `this.meshUri` and initiates `loadMesh()`.
2. `loadMesh()` parses the `meshUri` using `ModelPartUri.parse`.
3. It fetches the model using `Resources.for(this._gl).getModel(part.modelUri)`.
4. It extracts `meshData` from the model and assigns it to `this.mesh.meshData`.
5. It initializes the shader buffers using `this.shader.initBuffers(this._gl, meshData)`.

## Changing it
### Changing default primitive type
1. Modify the constructor in `MeshRendererBehaviour` to change `this.drawPrimitiveType = GLPrimitiveType.TRIANGLES;` to the desired `GLPrimitiveType`.

### Enabling/Disabling shadow reception
1. Change the value of `this.receiveShadows` property in `MeshRendererBehaviour`. This will automatically update the `u_receiveShadows` uniform in `draw()` if the shader is a `LitShader`.

### Switching from model-loaded mesh to local mesh data
1. Call `useMeshData(meshData)` instead of `useMeshUri(uri)`. This sets `this.meshUri = ''` and populates `this.mesh.meshData`.
2. Ensure `meshData` is correctly populated before calling `useMeshData` if the mesh is being created locally.

## Contracts & pitfalls
- `meshUri` being empty (`''`) dictates that the mesh data must be present in `this.mesh.meshData` (i.e., `serializesMesh` returns true).
- If `meshUri` is set, the mesh data is *not* saved in the scene object.
- The `draw()` method will return early if `this.mesh?.meshData` or `this.shader?._shaderProgram` is missing.
- `loadMesh()` relies on `ModelPartUri.parse` succeeding and the model/mesh existing in `Resources`.
- The `reflectionPoint()` uses `Culling.sphere()`'s center if `worldBounds(middle)` is true, otherwise it defaults to `this.transform.worldPosition`.

## Configuration
No configuration.
