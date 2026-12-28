# ShadowAtlasPass (`core/render/pass/shadow-atlas-pass.ts`)

This file manages the rendering of depth maps for shadow casting into a single texture atlas, handling caching and state tracking for efficiency.

## Look here to
- How to change the default shadow atlas size (`SHADOW_ATLAS_SIZE`).
- Where to modify the shadow filtering method (`ShadowFilter.Softer`).
- How to force a complete redraw of all shadow views every frame (`cacheViews`).
- Where to adjust the shadow strength globally (`enabled` property).
- How to track or modify the statistics gathered during the shadow pass (`ShadowStats`).

## Not here
- The definition of a light source: see [entities/lights/light.md].
- The logic for instanced rendering behavior: see [behaviours/renderer/instanced-mesh-renderer-behaviour.md].
- The structure of the shadow plan data: see [core/render/pass/shadow-atlas-pass.ts].
- The shader source definitions: see [shaders/embedded-shaders.ts].

## How it works
### Initializing the Pass
1. The `ShadowAtlasPass` constructor creates the `RenderTarget` (`this.atlas`) using `createAtlas(SHADOW_ATLAS_SIZE)`.
2. It initializes six different `CasterProgram` instances (`plain`, `skinned`, `instanced`, `instancedCut`, `plainCut`, `skinnedCut`) by calling `ShadowAtlasPass.casterProgram`.
3. A Uniform Buffer Object (`this.ubo`) is created and initialized to hold shadow uniform data.

### Rendering Shadow Views
1. The `render` method is the entry point, accepting a `ShadowPlan` and an array of `SceneEntity` casters.
2. It checks if the atlas size matches the plan's size; if not, it disposes and recreates the atlas, invalidating the cache.
3. It determines if any view is "dirty" by calling `casterChanges` and then `isDirty` for each view.
4. If any view is dirty, it sets up the rendering context (enabling scissor/depth tests, setting cull face to FRONT).
5. It iterates over dirty views, setting the viewport/scissor for each, clearing the depth buffer, calculating frustum planes using `Culling.frustumPlanes`, and then iterating over casters to call `drawDepth`.
6. After drawing, the view's state (light, matrix) is cached.
7. Finally, `ShadowPlanner.pack` is called to upload the view data into the `this.ubo`, which is then bound to the `SHADOWS_BINDING_POINT`.

### Caster State Tracking
1. `casterChanges` iterates through all provided casters, comparing their current state (matrix, version, buffers, etc.) against the stored `CasterState` in `this.casters`.
2. If a state differs, or if the entity is new, a change is recorded.
3. It updates the state for entities seen this frame and removes entities from the cache if they haven't been seen this frame.

### Drawing Depth for a Single Entity
1. `drawDepth` determines which `CasterProgram` to use based on the entity's renderer type (plain, skinned, instanced, cut).
2. It sets up the necessary uniforms (model matrix, texture units) and binds the appropriate buffers (position, UV, joint matrices).
3. If instancing is present, it uses `Instancing.bind` and calls `gl.drawElementsInstanced` for the main batch, and `drawOther` for any secondary batches.
4. If skinned, it calls `ShadowAtlasPass.disableSkinAttributes` after drawing to clean up.

## Changing it
### Modifying Caster State Tracking Logic
1. Modify `casterChanges` to change what properties are compared for state equality (e.g., adding a new property check).
2. If the comparison logic changes, ensure the `CasterState` interface reflects the new checked properties.
3. Test against entities that rely on the old state comparison to ensure backward compatibility.

### Changing the Shadow Atlas Size
1. Update the constant `SHADOW_ATLAS_SIZE` at the top of the file.
2. If the change is significant, update the logic within `render` to handle the atlas recreation gracefully, potentially adjusting the default size passed to `createAtlas`.

## Contracts & pitfalls
- The `this.casters` map relies on `SceneEntity` identity for state tracking; ensure entities are not being replaced or recycled without proper lifecycle management.
- `drawDepth` assumes that if `renderer.instancing` is present, the correct `Instancing.bind` and `Instancing.unbind` sequence is followed, especially when handling `instances.others`.
- The `casterChanges` method relies on `entity.getBehaviour(RendererBehaviour)` returning a valid renderer; failure here results in a default state being created.
- The `render` method assumes that `ShadowPlanner.pack` correctly consumes the data structure provided by `plan.views`.

## Configuration
No configuration.
