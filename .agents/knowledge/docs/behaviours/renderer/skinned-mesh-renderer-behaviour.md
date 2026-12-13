# SkinnedMeshRendererBehaviour (`src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts`)

This file implements a renderer behaviour responsible for drawing a mesh that is deformed by a skeleton using linear blend skinning on the GPU.

## Look here to
- How to specify the mesh and skin assets for a skinned mesh.
- Where to find the bone UUIDs that drive the skinning deformation.
- How to ensure the joint texture is updated correctly before rendering.
- What to check if the world bounds calculation is incorrect for a skinned object.
- How to serialize and deserialize the `SkinnedMeshRendererBehaviour` state.

## Not here
- The definition of the mesh or skin data structures: found in [core/model/model-data.md](/core/model/model-data.md).
- The logic for calculating bounding spheres: found in [core/render/culling.ts](/core/render/culling.md).
- The rendering pipeline setup for shadow passes: found in [core/render/pass/shadow-atlas-pass.ts](/core/render/pass/shadow-atlas-pass.ts).
- The core resource loading mechanism: found in [core/resources/resources.ts](/core/resources/resources.ts).

## How it works
### Initializing the Renderer
1. `SkinnedMeshRendererBehaviour.instanciate(gl)` creates the instance.
2. `initializeShader()` checks for the 'SKINNED' define, initializes the shader, and starts the asynchronous `load()` process.
3. `load()` parses `meshUri` and `skinUri` using `parseModelPartUri`.
4. It fetches `ModelData` using `Resources.for(this._gl).getModel(meshPart.modelUri)`.
5. It extracts `SkinnedMeshData` and `inverseBindMatrices` from the model.
6. `createJointTexture()` allocates and initializes the `_jointTexture` buffer based on the number of joints.
7. `jointReach` is calculated using `SkinnedMeshRendererBehaviour.jointReach()` to determine vertex influence spheres.
8. `loaded` is set to true, and `_deformationVersion` is incremented.

### Updating Joint Transforms Before Render
1. `beforeRender()` is called.
2. It first ensures bones are resolved via `resolveBones()` if necessary.
3. It traverses up the scene hierarchy from the parent to update all matrices (`top.updateMatrices()`).
4. It calculates `this.meshInverse` (inverse of the parent's model matrix).
5. It iterates through joints, calculating the final joint matrix: `scratch = meshInverse * boneWorld * inverseBind`.
6. It checks if the calculated matrix differs from the stored data; if not, it returns early.
7. If changed, it updates `this.jointData` and increments `_deformationVersion`.
8. It calls `gl.texSubImage2D()` to upload the new joint matrices to `_jointTexture`.

### Drawing the Mesh
1. `draw()` is called.
2. It ensures the renderer is loaded and the shader is active.
3. It binds `_jointTexture` to `JOINT_TEXTURE_UNIT` and sets the corresponding uniform in the shader.
4. It calls `super.draw()`.
5. It calls `ShadowAtlasPass.disableSkinAttributes()` to finalize the draw state.

## Changing it
### Modifying the Joint Reach Calculation
1. Modify the logic inside `SkinnedMeshRendererBehaviour.jointReach()` in `src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts` to change how the maximum distance is determined.
2. If the calculation relies on new data structures, ensure `SkinnedMeshData` in [core/model/model-data.md](/core/model/model-data.md) is updated to support the new input.
3. Update any relevant tests in the repository to validate the new reach calculation.

### Changing the Texture Update Frequency
1. Modify the condition in `beforeRender()` to control when `this._deformationVersion` is incremented and when `gl.texSubImage2D()` is called.
2. If you want to skip the check for matrix equality, remove the `changed` flag logic within the loop in `src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts`.

## Contracts & pitfalls
- The mesh data (`meshUri`) must point to a model containing a mesh part, and the skin data (`skinUri`) must point to a model containing a skin part.
- `boneIds` must contain UUIDs corresponding to entities that exist in the scene hierarchy and possess a `Transform`.
- The `beforeRender()` method relies on the parent's transform being up-to-date; if the scene graph update fails, the matrices will be stale.
- The `_jointTexture` must be correctly sized (`joints * 16` floats) based on the number of joints derived from the skin data.
- The `jointReach` calculation assumes that the inverse bind matrices are correctly provided for all joints referenced in the mesh weights.

## Configuration
No configuration.
