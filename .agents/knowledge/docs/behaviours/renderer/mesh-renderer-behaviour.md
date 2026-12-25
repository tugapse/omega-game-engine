# MeshRendererBehaviour (`behaviours/renderer/mesh-renderer-behaviour.ts`)

This file implements a renderer behaviour for mesh objects, handling advanced features like normal maps, lighting, and shadow mapping, and supports loading mesh geometry directly from external model files.

## Look here to
- How do I enable or disable shadow reception for a mesh?
- Where do I set the `meshUri` to load geometry from a specific model file?
- How is the fog configuration (`SceneFog`) accessed and used during rendering?
- What is the flow for loading a mesh when `meshUri` is set?
- How can I modify the shader uniforms related to cloud shadows or fog?

## Not here
- The definition of the base rendering behaviour: `RendererBehaviour` ([behaviours/renderer/renderer-behaviour.md]).
- The structure of the mesh data itself: `Mesh` ([core/mesh.md]).
- The logic for parsing model URIs: `ModelPartUri` ([core/model/model-part-uri.md]).
- The definition of the inspector fields: `defineInspector` ([core/inspector/inspector-spec.md]).

## How it works
### Initialization and Setup
1. The `MeshRendererBehaviour` is instantiated, setting `drawPrimitiveType` to `GLPrimitiveType.TRIANGLES`.
2. If `meshUri` is empty, `serializesMesh` returns true, meaning the mesh data is saved with the scene object.
3. If `meshUri` is set, `initializeShader` triggers `loadMesh()` to asynchronously load the geometry from the model file.

### Drawing a Mesh
1. The `draw()` method first checks if `this.mesh` and `this.shader` are available.
2. If the shader is a `LitShader`, it sets uniforms for `u_receiveShadows`, `u_shadowAtlasMap`, and calculates cloud shadow uniforms using `CloudShadows.of(this.fog)`.
3. `ActiveProbes.bind` is called to set up reflections if the shader is `LitShader` and `ActiveProbes.any` is true.
4. View and fog uniforms are set using data from `Camera.mainCamera` and `this.fog`.
5. `setShaderVariables()` is called, followed by `super.draw()`.

### Loading Mesh from URI
1. `useMeshUri(uri)` sets `this.meshUri` and initiates `loadMesh()`.
2. `loadMesh()` parses the `meshUri` using `ModelPartUri.parse()`.
3. It fetches the model using `Resources.for(this._gl).getModel(part.modelUri)`.
4. It retrieves the specific mesh data (`model.meshes[part.index]`) and assigns it to `this.mesh.meshData`.
5. If the shader is initialized, `this.shader.initBuffers()` is called to populate buffers.

## Changing it
### Modifying Fog Uniforms
1. Modify the logic within `draw()` where `this.fog` is used to set uniforms like `u_fogSun`, `u_fogAirTint`, etc.
2. Ensure that `this.fog.enabled` correctly gates the setting of these uniforms.

### Changing Mesh Loading Behavior
1. Alter the `loadMesh()` method to change how `Resources.for(this._gl).getModel()` is called or how `ModelPartUri.parse()` is validated.
2. If changing the required URI format, update the error message thrown in `loadMesh()`.

## Contracts & pitfalls
- If `meshUri` is set, the mesh data is loaded asynchronously via `loadMesh()`, and `draw()` will return early if loading is in progress.
- The `reflectionPoint()` defaults to `middle.center` if `worldBounds(middle)` is true, otherwise it uses `this.transform.worldPosition`.
- When loading from a model file, the mesh data is *not* saved in the scene object unless `meshUri` is empty (checked via `serializesMesh`).
- The `LitShader` must have a material with `reflection > 0` for `reflectsSky` to be true.

## Configuration
No configuration.
