# ShadowAtlasPass (`src/core/render/pass/shadow-atlas-pass.ts`)

This file manages the rendering of depth information for shadow casting into a single texture atlas, handling view caching and uploading shadow data to a uniform block.

## Look here to
- How to enable or disable shadow rendering entirely in `ShadowAtlasPass`?
- Where to modify the shadow filtering method used in the atlas?
- How to force a complete redraw of all shadow views for the next frame?
- What determines if a specific shadow view needs to be re-rendered?
- How to change the default size of the shadow atlas texture?

## Not here
- The definition of a `Light` entity: see [entities/lights/light.md](/entities/lights/light.md).
- The structure of the shadow plan data: see [core/render/pass/shadows.md](/core/render/pass/shadows.md) (implied by `ShadowPlan`).
- The specific shader source code used for casting: see [shaders/embedded-shaders.md](/shaders/embedded-shaders.md).

## How it works
### Initializing the Pass
1. The `ShadowAtlasPass` constructor creates the `RenderTarget` for the shadow atlas using `createAtlas(SHADOW_ATLAS_SIZE)`.
2. It initializes three caster programs (`plain`, `skinned`, `instanced`) using `ShadowAtlasPass.casterProgram` to handle different mesh types.
3. A uniform buffer object (`ubo`) is created and allocated to hold shadow data structures.

### Rendering Shadow Views
1. The `render` method is called with a `ShadowPlan` and list of `casters`.
2. It checks if the atlas size needs updating based on `plan.atlasSize`; if so, it disposes and recreates the atlas, invalidating the cache.
3. It determines which views are "dirty" by calling `casterChanges` and then `isDirty` for each view.
4. If any views are dirty, the pass enables depth testing and scissor testing on the atlas framebuffer.
5. For each dirty view, it sets the viewport/scissor, clears the depth buffer, calculates frustum planes, and iterates over casters.
6. For each caster, it checks if its bounds intersect the view frustum; if so, it calls `drawDepth` to render the depth.
7. The view's state (light, matrix) is cached, and `stats.redrawn` is incremented.
8. After rendering, the atlas is unbound, and the shadow data is packed using `packShadows` and uploaded to the `ubo` via `gl.bufferSubData`.

### Caster State Tracking
1. `casterChanges` iterates over all provided `casters` to compare their current state (matrix, version, buffer) against the stored `CasterState` in `this.casters`.
2. It updates the state or registers a new one. If a state changes, it records the entity's bounds as a change.
3. It iterates over `this.casters` to find entities that were present previously but are no longer in the current frame's caster list, marking them as changed.

## Changing it
### Adjusting Shadow Atlas Size
1. Modify `SHADOW_ATLAS_SIZE` constant in `../shadows`.
2. If dynamic sizing is needed, ensure the `plan.atlasSize` provided in the `ShadowPlan` is correctly calculated upstream.
3. The `render` method handles the recreation of the atlas when `plan.atlasSize` differs from `this.atlas.width`.

### Modifying Caster Drawing Logic
1. Change the logic inside `drawDepth` to alter how geometry is drawn (e.g., changing the shader used, or how instancing is handled).
2. If changing the rendering path, ensure the corresponding `CasterProgram` is updated via `ShadowAtlasPass.casterProgram` to reflect new uniform/attribute locations.
3. If changing the shader logic, update the embedded shaders referenced in `EMBEDDED_SHADERS` via [shaders/embedded-shaders.md](/shaders/embedded-shaders.md).

## Contracts & pitfalls
- The `casterChanges` method relies on `RendererBehaviour` providing a consistent `deformationVersion` and `shader.buffers.position` for correct state tracking.
- The `equal` function assumes matrices are always 16-element `Float32Array`s for comparison.
- The `render` method assumes that `plan.views` contains at most `MAX_SHADOW_VIEWS` valid views.
- The atlas texture parameters (`gl.TEXTURE_COMPARE_MODE`, `gl.TEXTURE_COMPARE_FUNC`) are hardcoded for PCF sampling; changing these requires updating `createAtlas`.

## Configuration
No configuration.
