# ShadowAtlasPass (`core/render/pass/shadow-atlas-pass.ts`)

This file manages the rendering of depth maps for all shadow casters into a single texture atlas, which is then uploaded to a Uniform Buffer Object for use by the lit shaders.

## Look here to
- How to change the shadow atlas size or update the atlas when the plan size changes.
- How to force a complete redraw of all shadow views by invalidating the cache.
- Where to modify the shadow filtering method used in the atlas lookup.
- How to adjust the logic that determines if a specific shadow view needs to be redrawn (`isDirty`).
- How to change the default shadow atlas size used if the `ShadowPlan` does not specify one.

## Not here
- The definition of a light source: detailed in [entities/lights/light.md](/entities/lights/light.md).
- The structure of the shadow plan data: defined in [../shadows.md](/../shadows.md).
- The specific rendering behavior for instanced meshes: detailed in [behaviours/renderer/instanced-mesh-renderer-behaviour.md](/behaviours/renderer/instanced-mesh-renderer-behaviour.md).

## How it works
### Initializing the Pass
1. The `ShadowAtlasPass` constructor creates the depth `RenderTarget` (`this.atlas`) using `createAtlas(SHADOW_ATLAS_SIZE)`.
2. It initializes six different `CasterProgram` instances (`plain`, `skinned`, `instanced`, `instancedCut`, `plainCut`, `skinnedCut`) by calling `ShadowAtlasPass.casterProgram` for each type.
3. A `WebGLBuffer` (`this.ubo`) is created and sized for the shadow uniform data (`this.uboData`).

### Rendering Shadow Views
1. The `render(plan, casters)` method is called, starting the process.
2. It checks if the atlas size in the `plan` matches the current atlas size; if not, it disposes the old atlas and creates a new one, invalidating the cache.
3. It determines if any view is dirty by calling `casterChanges(casters)` to track caster state and then mapping over `plan.views` to call `isDirty`.
4. If any view is dirty, the rendering sequence begins:
    a. The atlas is bound, and `gl.SCISSOR_TEST` and `gl.DEPTH_TEST` are enabled.
    b. For each dirty view, the viewport and scissor are set to the view's rectangle (`view.rect`).
    c. Frustum planes are calculated using `Culling.frustumPlanes(view.matrix, this.planes)`.
    d. It iterates over all `casters`, checks if the caster's bounds intersect the view's frustum, and calls `drawDepth(entity, view.matrix)` if necessary.
    e. The view's state (light and matrix) is cached in `this.cache[i]`.
5. After rendering, the atlas is unbound, and the shadow data is packed and uploaded to the UBO using `ShadowPlanner.pack` and `gl.bufferSubData`.

### Drawing Depth for a Single Caster
1. `drawDepth(entity, lightMatrix)` determines the correct `CasterProgram` based on the entity's renderer type (plain, skinned, instanced, cut).
2. It sets up the necessary uniforms, including the combined model-light matrix.
3. It binds the position buffer and enables the position attribute.
4. If the caster has a cut-out texture, it binds the UV buffer and sets the texture and cutoff uniforms.
5. If the caster is skinned, it binds the joint texture and calls `shader.bindSkinAttributes`.
6. It executes the draw call: `gl.drawElementsInstanced` if instanced, or `gl.drawElements` otherwise.

## Changing it
### Changing the Shadow Atlas Size
1. Modify `SHADOW_ATLAS_SIZE` constant in `../shadows.ts` (or wherever it is defined).
2. Update the constructor to use the new size when calling `this.createAtlas(SHADOW_ATLAS_SIZE)`.
3. Ensure any external systems relying on the atlas size are updated to match the change.

### Changing Caster State Tracking Logic
1. Modify `casterChanges(casters)` to change which properties of `SceneEntity` are compared for state equality (e.g., adding a new property to check for change).
2. If a new property is added, ensure the corresponding `CasterState` interface is updated.
3. If the change affects bounding sphere calculation, update `Culling.sphere()` usage or related logic.

### Altering Shadow View Redraw Condition
1. Modify `isDirty(index, light, matrix, changes)` to change the criteria for redrawing (e.g., checking for a specific entity ID change instead of just bounding box overlap).
2. If the logic relies on external data, ensure that data is available to the `changes` array passed into this function.

## Contracts & pitfalls
- The `CasterState` relies on `renderer?.deformationVersion` being available on the renderer behaviour; if this is missing, the caster state tracking might fail or default incorrectly.
- The `drawDepth` method relies on the entity having a valid `renderer` behaviour that exposes `shader`, `buffers`, and `transform`.
- The `casterChanges` method assumes that if an entity is present in `casters` but not in `this.casters`, it is a new entity that must be initialized.
- The atlas texture parameters (`gl.TEXTURE_COMPARE_MODE`, `gl.TEXTURE_COMPARE_FUNC`, etc.) are hardcoded in `createAtlas` and must be consistent with how the lit shader expects the depth map to be sampled.

## Configuration
No configuration.
