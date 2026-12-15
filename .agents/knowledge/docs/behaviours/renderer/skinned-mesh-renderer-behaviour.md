# SkinnedMeshRendererBehaviour (`src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts`)

This file manages the rendering of a mesh deformed by a skeleton using linear blend skinning implemented on the GPU. It handles loading mesh and skin data, calculating bone transformations, and updating a joint texture for shader consumption.

## Look here to
- How to change the mechanism for calculating the joint reach distances for a mesh?
- Where is the logic to update the `_jointTexture` based on current bone poses?
- How to load the mesh and skin data using `meshUri` and `skinUri`?
- What are the required inputs (`meshUri`, `skinUri`, `boneIds`) for this behaviour?
- How to ensure the mesh bounds are correctly calculated considering bone scaling?

## Not here
- The definition of the mesh data structure: see [core/model/model-data.md](/core/model/model-data.md).
- The definition of the bone entity transforms: see [core/transform.ts](/core/transform.md).
- The mechanism for fetching model assets: see [core/resources/resources.ts](/core/resources/resources.md).
- The shader uniform definitions: see [enums/shader-uniforms.enum.md](/enums/shader-uniforms.enum.md).

## How it works
### Initialization and Loading
1. `initializeShader()` is called, which pushes 'SKINNED' to the shader defines and starts the `load()` process.
2. `load()` parses `meshUri` to get `meshPart` and fetches `ModelData` via `Resources.for(this._gl).getModel(meshPart.modelUri)`.
3. It retrieves `SkinnedMeshData` from the model and uses `skinUri` to find `inverseBindMatrices`.
4. `this.mesh.meshData` is set, buffers are initialized via `this.shader!.initBuffers()`, and `createJointTexture()` is called.
5. `jointReach` is calculated using the static method `jointReach(meshData, inverseBindMatrices)`.
6. `this.loaded` is set to true, and `_deformationVersion` is incremented.

### Rendering Update Flow (`beforeRender`)
1. `beforeRender()` checks if loaded and if bone transforms are resolved (calling `resolveBones()` if necessary).
2. It traverses up the parent hierarchy to find the root transform and calls `top.updateMatrices()` to ensure all transforms are current.
3. `this.meshInverse` is calculated as the inverse of the parent's model matrix.
4. The code iterates through joints, calculating the joint matrix as `inverse(meshWorld) * boneWorld * inverseBind`.
5. It checks if the calculated joint matrices differ from the current `this.jointData` to determine if an update is necessary.
6. If changed, `_deformationVersion` is incremented, and `gl.texSubImage2D` updates the `_jointTexture`.

### Drawing (`draw`)
1. `draw()` checks if loaded and if the shader program exists.
2. It activates the texture unit (`JOINT_TEXTURE_UNIT`) and binds `this._jointTexture`.
3. It sets the uniform `U_JOINT_TEXTURE` in the shader to point to `JOINT_TEXTURE_UNIT`.
4. `super.draw()` is called, followed by disabling skin attributes via `ShadowAtlasPass.disableSkinAttributes()`.

## Changing it
### Modifying the Joint Matrix Calculation
1. Locate the loop inside `beforeRender()` where `mat4.multiply(this.scratch, this.scratch, this.inverseBindMatrices[j])` occurs.
2. Adjust the matrix multiplications to implement a different skinning formula if required.
3. Ensure `this.meshInverse` is correctly calculated based on the parent's transform before this loop runs.

### Changing how Joint Reach is Determined
1. Modify the static method `jointReach(meshData, inverseBinds)` in `src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts`.
2. If the logic needs to depend on runtime data, this method must be refactored to accept state or become an instance method.
3. If the calculation changes, ensure the initialization logic in `load()` still correctly calls this method.

## Contracts & pitfalls
- `meshUri` must point to a model containing a mesh part (`<model>#mesh/<n>`).
- `skinUri` must point to a model containing a skin part (`<model>#skin/<n>`) if skinning is required.
- The `boneIds` array must contain UUIDs corresponding to entities that are ancestors of the mesh, and these entities must have valid `Transform` objects available in the scene for `worldBounds` and `beforeRender` to function correctly.
- The `beforeRender` logic relies on the parent's transform being up-to-date via `top.updateMatrices()`; failure to update the hierarchy will result in stale joint data.
- `jointReach` assumes vertex weights are structured such that the best influence joint index `j` can be found by iterating through weights (up to 4 influences).
- The texture update in `beforeRender` is optimized to skip GPU updates if the calculated matrices haven't changed since the last frame.

## Configuration
No configuration.
