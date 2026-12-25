# SkinnedMeshRendererBehaviour (`src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts`)

This file implements the rendering behavior for meshes deformed by a skeleton using linear blend skinning on the GPU, managing the necessary joint transformation data.

## Look here to
- How do I change the mesh or skin associated with this renderer?
- Where is the logic to calculate the bounding sphere for a skinned mesh?
- How is the joint transformation texture updated before rendering?
- What defines the influence radius (joint reach) for a vertex?
- How do I ensure the renderer uses the correct shader configuration for skinning?

## Not here
- The definition of the mesh or skin data itself: found in [core/model/model-data.md](/core/model/model-data.md).
- Parsing of model URIs: handled by [core/model/model-part-uri.ts](/core/model/model-part-uri.md).
- The core transformation logic for entities: defined in [core/transform.ts](/core/transform.md).
- The definition of rendering passes like ShadowAtlasPass: in [core/render/pass/shadow-atlas-pass.ts](/core/render/pass/shadow-atlas-pass.md).

## How it works
### Initialization and Loading
1. `initializeShader()`: Checks for the 'SKINNED' define in the shader, initializes the shader, and starts the `load()` process.
2. `load()`: Parses `meshUri` and `skinUri` using `ModelPartUri.parse()`. It fetches `ModelData` via `Resources.for(this._gl).getModel()`. It extracts `SkinnedMeshData` and `inverseBindMatrices`. It initializes the mesh data, sets up buffers, calls `createJointTexture()`, calculates `jointReach()`, and sets `loaded = true`.

### Frame Update (Before Render)
1. `beforeRender()`: Checks if loaded. If bones are unresolved, it calls `resolveBones()`. It updates the parent's matrices up to the root. It calculates `meshInverse` (inverse of parent's model matrix). It iterates through joints, calculating the joint matrix as `meshInverse * boneWorld * inverseBind`, and updates `jointData` if any matrix has changed. If changed, it increments `_deformationVersion` and calls `gl.texSubImage2D()` to update the joint texture.

### Rendering
1. `draw()`: Checks if loaded. It uses `this.shader.use()`, activates `JOINT_TEXTURE_UNIT`, binds `this._jointTexture`, sets the uniform `U_JOINT_TEXTURE`, and calls `super.draw()`. It then calls `ShadowAtlasPass.disableSkinAttributes()`.

### Bounding Sphere Calculation
1. `worldBounds(out: Sphere)`: If loaded and bones are resolved, it iterates through joints. For each joint, it calculates the bounding sphere radius using `(this.jointReach[j] ?? -1) * scale` (where scale is derived from parent's transform). It updates the min/max bounds based on the joint's world translation.

## Changing it
### Modifying the Joint Matrix Calculation
1. Modify the matrix multiplication sequence inside `beforeRender()` to change how the joint matrix is computed (e.g., changing the order of multiplication).
2. Ensure the resulting matrix is correctly stored in `this.jointData` at the correct offset (`j * 16`).
3. Verify that `this.meshInverse` is correctly calculated as the inverse of the parent's model matrix.

### Changing the Bounding Sphere Calculation Logic
1. Modify the radius calculation within `worldBounds()` to use a different metric than `(this.jointReach[j] ?? -1) * scale`.
2. Ensure that `this.jointReach` is correctly populated by `jointReach()` before calling `worldBounds()`.

## Contracts & pitfalls
- The mesh data must be of type `SkinnedMeshData` when loading from `meshUri`.
- `boneIds` must contain UUIDs corresponding to entities whose transforms are available in the scene hierarchy when `beforeRender()` runs.
- The `jointData` texture must be updated via `gl.texSubImage2D()` in `beforeRender()` if any joint matrix changes, otherwise the shader will use stale data.
- The `jointReach` calculation relies on the vertex weights correctly pointing to a valid joint index (`j`) within the bounds of `inverseBindMatrices.length`.
- The `draw()` method assumes `JOINT_TEXTURE_UNIT` is correctly set up in the shader uniforms.

## Configuration
No configuration.
