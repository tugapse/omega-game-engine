# ShadowAtlasPass (`src/core/render/pass/shadow-atlas-pass.ts`)

This file manages the rendering of depth maps for shadow casting, compiling multiple shadow views into a single texture atlas and uploading the necessary shadow data to the rendering pipeline.

## Look here to
- How do I change the default size of the shadow atlas (`SHADOW_ATLAS_SIZE`)?
- Where can I modify the shadow filtering quality (e.g., from `Softer` to `Harder`)?
- How do I force all shadow views to redraw every frame, bypassing caching?
- What is the process for updating the shadow data structure (`ShadowPlan`) used by the lit shader?
- How is the depth map generated for a specific entity from a light's perspective?

## Not here
- The definition of a `Light` entity: see [entities/lights/light.md](/entities/lights/light.md).
- The structure of the shadow data layout (`SHADOWS_LAYOUT`): see [core/render/pass/shadow-atlas-pass.ts](/core/render/pass/shadow-atlas-pass.ts) (constants).
- The logic for how shadow data is consumed by the lit shader: see [shaders/shader.md](/shaders/shader.md).

## How it works
### Shadow Atlas Generation Flow
1. The `ShadowAtlasPass` is initialized, creating a `RenderTarget` (`this.atlas`) based on `SHADOW_ATLAS_SIZE`.
2. The `render` method is called with a `ShadowPlan` and an array of `SceneEntity` casters.
3. The pass checks if the atlas size needs updating; if so, it disposes the old atlas and creates a new one, invalidating the cache.
4. It determines which views are "dirty" by calling `casterChanges` to track entity state and then `isDirty` for each view against the cached state.
5. If any views are dirty, the pass enables `SCISSOR_TEST` and `DEPTH_TEST`, binds the atlas, and iterates over the dirty views.
6. For each dirty view, it sets the viewport and scissor to the view's rectangle, clears the depth buffer, and iterates over all casters.
7. For each caster, it checks if the caster's bounds intersect the view's frustum (using `sphereInFrustum`).
8. If the caster is relevant, `drawDepth` is called, which selects the appropriate program (`plain`, `skinned`, `instanced`, or `instancedCut`) and renders the entity's depth geometry using the light's matrix combined with the entity's model matrix.
9. After drawing all dirty views, the pass updates its internal cache for those views.
10. Finally, `packShadows` is called to organize the view data, and the resulting uniform data is uploaded to the `ubo` and bound to `SHADOWS_BINDING_POINT`.

### Caster State Tracking Flow
1. `casterChanges` iterates through all provided `casters`.
2. For each entity, it checks if the current state (matrix, version, buffer) matches the stored `CasterState`.
3. If the state is new or changed, it updates the state and records the entity's bounds change in the `changes` array.
4. It also iterates over the internal `this.casters` map to find entities that disappeared this frame, recording their removal.

## Changing it
### Modifying Shadow Caster Programs
1. Determine which type of caster (plain, skinned, instanced, cut) needs a new rendering path.
2. Modify the logic inside `drawDepth` to select the correct `CasterProgram` based on the entity's renderer properties.
3. If a new program is required, use `ShadowAtlasPass.casterProgram` to link the necessary vertex/fragment shaders, ensuring the new program is added to the `plain`, `skinned`, `instanced`, or `instancedCut` fields.

### Changing Shadow Atlas Size or Filter
1. Update the constant `SHADOW_ATLAS_SIZE` or the `ShadowFilter` enum value used in the `ShadowAtlasPass` constructor or `render` method.
2. If changing the size, ensure that any calling code that relies on the old size is aware of the potential atlas recreation triggered by the size mismatch check in `render`.

## Contracts & pitfalls
- The `casterChanges` method relies on `entity.getBehaviour(RendererBehaviour)` to correctly retrieve the `deformationVersion` and `shader` information for state comparison.
- The `drawDepth` method assumes that if `instances` is present, the correct program (`instanced` or `instancedCut`) is selected, and it handles the instancing via `bindInstances`/`unbindInstances`.
- The `equal` function strictly checks the first 16 elements of the matrices; any difference outside this range will be ignored by the dirty check.
- The shadow atlas texture is configured for comparison sampling (`gl.COMPARE_REF_TO_TEXTURE`), which is critical for the lit shader to function correctly.

## Configuration
No configuration.
