# ShadowAtlasPass (`src/core/render/pass/shadow-atlas-pass.ts`)

This file manages the rendering of depth maps for shadow casting by drawing all relevant scene casters into a single shadow atlas texture. It handles caching to avoid redundant depth rendering for static or unchanged objects.

## Look here to
- determine if this file is responsible for shadow map generation for the scene
- understand how the `ShadowAtlasPass` decides whether to redraw a shadow view
- find out how to modify the shadow atlas size or filtering method
- see how caster state is tracked and compared across frames
- implement a change to the rendering pipeline that requires updating the shadow atlas data buffer

## Not here
- The definition of a light source: see [entities/lights/light.md](/entities/lights/light.md).
- The structure of the shadow plan data: see [shadows](/core/render/pass/shadow-atlas-pass.ts#shadow-plan-data).
- The logic for instanced mesh rendering: see [behaviours/renderer/instanced-mesh-renderer-behaviour.md](/behaviours/renderer/instanced-mesh-renderer-behaviour.md).
- The definition of the shadow atlas texture units: see the exported constants in this file.

## How it works
### Initializing the Pass
1. The `ShadowAtlasPass` constructor creates the `RenderTarget` (`this.atlas`) for the shadow atlas using `createAtlas(SHADOW_ATLAS_SIZE)`.
2. It initializes six specialized `CasterProgram` instances (`plain`, `skinned`, `instanced`, `instancedCut`, `plainCut`, `skinnedCut`) by calling `ShadowAtlasPass.casterProgram` for different rendering modes.
3. It allocates and initializes the Uniform Buffer Object (`this.ubo`) for shadow data.

### Rendering the Shadow Atlas
1. The `render(plan, casters)` method is the entry point. It checks if the atlas size needs updating based on `plan.atlasSize`.
2. It calls `casterChanges(casters)` to determine which casters have moved or changed state since the last frame.
3. It iterates through the views in `plan.views` and checks if each view is `dirty` using `isDirty`, which compares cached light/matrix data against current caster changes.
4. If any view is dirty, the pass enables `SCISSOR_TEST` and `DEPTH_TEST`, binds the atlas, and iterates over the dirty views.
5. For each dirty view, it sets the viewport and scissor to the view's rectangle, clears the depth, calculates frustum planes using `Culling.frustumPlanes`, and then iterates over all `casters`.
6. If a caster's bounds intersect the view's frustum, `drawDepth(entity, view.matrix)` is called to render the caster's depth into the atlas for that specific view.
7. After drawing all dirty views, the pass updates the `ShadowPlanner` with the view data and uploads the necessary matrices and rectangles to the `this.ubo`.

### Caster State Tracking
1. `casterChanges(casters)` iterates over all provided `casters`, retrieving the current state (matrix, version, buffers) from the entity's renderer behaviour.
2. It compares this current state against the stored `CasterState` in `this.casters`.
3. If the state is new or changed, the entity's state is updated, and a change indicator (bounding sphere or `null`) is recorded in the returned array.
4. Any entities remaining in `this.casters` that were not in the current frame's `casters` list are marked as changed.

## Changing it
### Adjusting Shadow Filtering
1. Modify the `filter` property in `ShadowAtlasPass` to change the PCF sampling method (e.g., from `ShadowFilter.Softer` to another defined value).
2. Ensure that the corresponding shader logic in the lit shader correctly interprets the new filter setting.

### Changing Shadow Atlas Size
1. Update the default value of `SHADOW_ATLAS_SIZE` in `src/core/render/pass/shadow-atlas-pass.ts` or adjust the size passed to `createAtlas` when initializing the pass.
2. If the size changes, the `render` method will automatically dispose of the old atlas and create a new one, invalidating the cache.

### Modifying Caster State Check Logic
1. Alter the comparison logic within `casterChanges(casters)` to include or exclude specific entity properties (e.g., checking a new property on `renderer`).
2. If a new property is checked, ensure the corresponding `CasterState` interface is updated and that the entity's renderer provides this data.

## Contracts & pitfalls
- The `CasterState.matrix` must be compared using `ShadowAtlasPass.equal` for accurate state tracking; direct equality checks are insufficient.
- The `render` method relies on `plan.views` being correctly ordered and sized up to `MAX_SHADOW_VIEWS`.
- `gl.cullFace(gl.FRONT)` is used during depth rendering to mitigate shadow acne; changing this risks visual artifacts.
- The `casters` array passed to `render` must contain all entities that might cast shadows for the frame to be complete.
- The `this.uboData` size must match the expected layout defined in `SHADOWS_LAYOUT.slots * 4`.

## Configuration
No configuration.
