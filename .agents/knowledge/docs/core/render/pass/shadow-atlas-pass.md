# ShadowAtlasPass (`src/core/render/pass/shadow-atlas-pass.ts`)

This file manages the rendering of depth maps for shadow casting by drawing the depth of all planned shadow views into a single texture atlas.

## Look here to
- How to configure the shadow atlas size if it needs to change from the default `SHADOW_ATLAS_SIZE`.
- Where to modify the shadow filtering method used when sampling the atlas (`ShadowFilter`).
- How to force a complete redraw of all shadow views by invalidating the cache.
- Where to check if a specific shadow view needs to be redrawn due to caster movement or change.
- How to bind the shadow atlas texture for use in the lit shader.

## Not here
- The definition of the shadow plan or the individual light sources ([entities/lights/light.md]).
- The specific logic for instancing meshes ([behaviours/renderer/instanced-mesh-renderer-behaviour.md]).
- The structure of the shadow data uploaded to the GPU ([shaders/shader-sources.ts]).

## How it works
### Shadow Atlas Rendering Flow
1. The `render` method is called with a `ShadowPlan` and an array of `casters`.
2. It checks if the atlas size matches the plan's size; if not, it disposes and recreates the atlas, and calls `invalidate()`.
3. It determines which views are dirty by calling `casterChanges(casters)` to update caster states and then iterating through views, calling `isDirty()` for each.
4. If any view is dirty, the rendering pipeline is activated: `gl.enable(gl.SCISSOR_TEST)` and `gl.enable(gl.DEPTH_TEST)` are set up.
5. For each dirty view, the viewport and scissor are set to the view's rectangle (`view.rect`).
6. The depth buffer is cleared (`gl.clear(gl.DEPTH_BUFFER_BIT)`).
7. Frustum planes are calculated using `Culling.frustumPlanes(view.matrix, this.planes)`.
8. The code iterates through `casters`, checks if the caster's bounds intersect the view's frustum, and calls `drawDepth(entity, view.matrix)` if it does.
9. The view's state (light and matrix) is cached in `this.cache[i]`.
10. After drawing all dirty views, the atlas is unbound, and the shadow data is packed into the UBO using `ShadowPlanner.pack()`, which is then uploaded to the GPU via `gl.bufferSubData()`.

### Caster State Tracking Flow
1. `casterChanges(casters)` iterates over all provided `casters`.
2. For each entity, it retrieves the renderer's state (matrix, version, buffers, etc.).
3. It compares the current state against the stored state in `this.casters`.
4. If the state has changed, or if the entity is new, the state is updated, and a change indicator (bounding sphere or `null`) is recorded.
5. Entities in `this.casters` that were not seen this frame are removed, and their state is marked as changed.

## Changing it
### Modifying Shadow Filtering
1. Change the `this.filter` property in `ShadowAtlasPass` to a different value from `ShadowFilter`.
2. Ensure that the corresponding sampler logic in the lit shader correctly handles the new filter type.

### Changing Atlas Size
1. Modify the `SHADOW_ATLAS_SIZE` constant or the logic within `render()` to accept a different size parameter.
2. If the size changes, the `render` method automatically calls `this.atlas.dispose()` and recreates the atlas, which also calls `this.invalidate()`.

## Contracts & pitfalls
- The `render` method relies on `ShadowPlanner.pack` to correctly map the view data into the `this.uboData` structure based on `SHADOWS_LAYOUT`.
- `drawDepth` assumes that if an entity has a renderer, it has a `transform.modelMatrix` available for the draw matrix.
- The `casterChanges` method relies on `RendererBehaviour` providing consistent `deformationVersion` and `alphaCut` properties for accurate state tracking.
- The `isDirty` check relies on `Culling.sphereInFrustum` correctly determining intersection between the view frustum and the caster's bounding sphere.

## Configuration
No configuration.
