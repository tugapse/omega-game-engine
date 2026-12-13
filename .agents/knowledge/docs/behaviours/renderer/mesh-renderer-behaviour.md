# MeshRendererBehaviour (`src/behaviours/renderer/mesh-renderer-behaviour.ts`)

This class extends `RendererBehaviour` to handle the rendering of mesh objects, supporting advanced features like normal maps, lighting, and shadow mapping.

## Look here to
- How to configure the mesh to be loaded from a model file instead of being saved in the scene
- Where to find the uniform locations for normal, specular, roughness, AO, and emissive maps
- How to check if the mesh data is loaded when using `meshUri`
- How to modify the rendering behavior when `receiveShadows` is toggled
- Where to adjust the fog parameters used during the draw call

## Not here
- The definition of the base rendering behavior: `RendererBehaviour` ([./renderer-behaviour.md](/behaviours/renderer/renderer-behaviour.md)).
- The structure of the model part URI parsing: `parseModelPartUri` ([core/model/model-data.md](/core/model/model-data.md)).
- The definition of the shadow atlas unit: `SHADOW_ATLAS_UNIT` ([core/render/pass/shadow-atlas-pass.md](/core/render/pass/shadow-atlas-pass.md)).
- The structure of serialized data: `JsonSerializedData` ([interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts)).

## How it works
### Mesh loading flow
1. Check if `this.mesh` has `meshData` or if `this.shader` has `_shaderProgram`. If not, `draw()` returns early.
2. If the shader is an instance of `LitShader`, set `u_receiveShadows` based on `this.receiveShadows` and bind `u_shadowAtlasMap` to `SHADOW_ATLAS_UNIT`.
3. If the shader is not `LitShader`, call `getWorldMatrixLocations()` to set up world matrix uniforms.
4. Set the view matrix (`U_VIEW_MATRIX`) using `Camera.mainCamera.viewMatrix`.
5. Set fog uniforms (`U_FOG_ENABLED`, `U_FOG_COLOR`, etc.) if `this.fog.enabled` is true.
6. Call `super.setShaderVariables()` and `super.draw()`.

### Mesh loading from URI flow
1. If `this.meshUri` is set and `this.meshData` is null, `initializeShader()` triggers `loadMesh()`.
2. `loadMesh()` uses `parseModelPartUri(this.meshUri)` to get model and index.
3. It fetches the model using `Resources.for(this._gl).getModel(part.modelUri)` ([core/resources/resources.md](/core/resources/resources.md)).
4. It retrieves `meshData` from the model and sets `this.mesh.meshData = meshData`.
5. If a shader exists, `this.shader.initBuffers(this._gl, meshData)` is called to set up buffers.

## Changing it
### Changing the default fallback texture for a map
1. Modify the `getDefaultTexture` method to change the `Uint8Array` used for the specified `type` ('white', 'black', or 'normal').
2. Ensure the texture parameters (`TEXTURE_MIN_FILTER`, `TEXTURE_MAG_FILTER`) remain set to `NEAREST` for correct 1x1 rendering.

### Modifying how mesh data is loaded from a model file
1. Change the logic inside `loadMesh()` to alter how `part.modelUri` is resolved or how `model.meshes[part.index]` is accessed.
2. If the data source changes, ensure `Resources.for(this._gl).getModel()` can still resolve the new URI format.

### Altering the required uniforms for non-Lit shaders
1. Modify `getWorldMatrixLocations()` to fetch different uniforms from `this.shader._shaderProgram` instead of `U_WORLD_MATRIX` and `U_WORLD_INVERSE_TRANSPOSE_MATRIX`.
2. Update the logic in `draw()` to handle the new uniform requirements for non-`LitShader` instances.

## Contracts & pitfalls
- If `this.meshUri` is set, the mesh data is never saved in the scene; the vertices must be read from the model file via `loadMesh()`.
- When using `LitShader`, the shadow atlas and its views are bound by the render pipeline, and `u_shadowAtlasMap` is hardcoded to `SHADOW_ATLAS_UNIT`.
- If `this.shader` is not an instance of `LitShader`, the mesh will collapse to a point unless `getWorldMatrixLocations()` is called to set `U_WORLD_MATRIX` and `U_WORLD_INVERSE_TRANSPOSE_MATRIX`.
- The `getDefaultTexture` method relies on specific `Uint8Array` values for its fallback types ('white', 'black', 'normal').

## Configuration
No configuration.
