# MeshRendererBehaviour (`src/behaviours/renderer/mesh-renderer-behaviour.ts`)

This class extends `RendererBehaviour` to handle the rendering of mesh-based objects, supporting advanced features like normal maps, lighting, and shadow mapping.

## Look here to
- How to configure the object to receive shadows from the scene?
- Where is the logic to load mesh data from a model file based on `meshUri`?
- How to ensure texture maps (normal, specular, roughness, AO, emissive) are correctly bound, including fallbacks?
- What is the flow when drawing a mesh that originates from a model file versus one saved directly in the scene?
- How to change the default primitive type used for rendering?

## Not here
- The definition of the base rendering behavior: see `RendererBehaviour` in `./renderer-behaviour.ts`.
- The structure of the model part URI parsing: see `parseModelPartUri` in `core/model/model-data.md`.
- The definition of the shadow atlas unit: see `SHADOW_ATLAS_UNIT` in `core/render/pass/shadow-atlas-pass.md`.
- The structure of the serialized data: see `JsonSerializedData` in `interfaces/json-serialized-data.ts`.

## How it works
### Mesh loading from model file
1. If `meshUri` is set, `initializeShader` triggers `loadMesh()`.
2. `loadMesh()` uses `parseModelPartUri` to extract model and mesh index.
3. It fetches the model via `Resources.for(this._gl).getModel(part.modelUri)` from `core/resources/resources.md`.
4. It retrieves `meshData` from the model and sets `this.mesh.meshData`.
5. If successful, `this.shader.initBuffers` is called to set up buffers.

### Drawing the mesh
1. `draw()` checks if `this.mesh` and `this.shader` are available.
2. If the shader is a `LitShader`, it sets shadow uniforms (`u_receiveShadows`, `u_shadowAtlasMap`) and calls `setShaderVariables()`.
3. If the shader is not `LitShader`, it calls `getWorldMatrixLocations()` to ensure the mesh doesn't collapse to a point.
4. The view matrix is set using `Camera.mainCamera.viewMatrix`.
5. Fog parameters are set conditionally based on `this.fog.enabled`.
6. `super.setShaderVariables()` and `super.draw()` complete the rendering.

### Texture Map Setup
1. `setNormalMapsInformation()` is called during setup.
2. It calls `getNormalMapLocations()` to find uniform/attribute locations for maps and matrices.
3. It iterates over material textures (`material.normalTex`, etc.) and calls `bindMap()`.
4. `bindMap()` uses the texture from `mapData` if present, otherwise it calls `getDefaultTexture()` to generate a 1x1 fallback texture.

## Changing it
### Changing the default rendering primitive
1. Modify the `constructor` to change `this.drawPrimitiveType = GLPrimitiveType.TRIANGLES;` to a different `GLPrimitiveType`.

### Implementing a custom texture map fallback
1. Modify `getDefaultTexture()` to change the `Uint8Array` pixel data for a specific `type` ('white', 'black', or 'normal').
2. If the fallback logic needs to be more complex, consider extending `getDefaultTexture` or modifying `bindMap`.

## Contracts & pitfalls
- The `meshUri` determines serialization: if it is empty, the mesh data is saved in the scene; if it is set, the mesh is loaded from the model file and not saved.
- When drawing, if the shader is not a `LitShader`, `u_worldMatrix` will remain zero unless `getWorldMatrixLocations()` is called, causing the mesh to collapse to a point.
- `getDefaultTexture` relies on specific `Uint8Array` values for its fallback types; changing these affects rendering behavior when maps are missing.
- The `_meshLoading` promise must be respected via `whenMeshLoaded()` before relying on mesh data loaded from a model file.

## Configuration
No configuration.
