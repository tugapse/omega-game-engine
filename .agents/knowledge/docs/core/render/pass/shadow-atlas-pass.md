# ShadowAtlasPass (`src/core/render/pass/shadow-atlas-pass.ts`)

This file manages the rendering of depth maps for shadow casting, aggregating the depth of all relevant casters into a single shadow atlas texture.

## Look here to
- change the shadow filtering method used when sampling the atlas (e.g., from Softer to Harder)
- modify the logic determining if a shadow view needs to be redrawn based on caster movement or light changes
- adjust the size of the shadow atlas texture (SHADOW_ATLAS_SIZE)
- implement a different caching strategy for shadow views (e.g., disabling `cacheViews`)
- change how shadow data is packed into the Uniform Buffer Object (UBO)
- alter the rendering pipeline setup for specific caster types (plain, skinned, instanced)

## Not here
- The definition of a light source: see [entities/lights/light.md](/entities/lights/light.md).
- The structure of the shadow plan containing view data: see [../shadows.md](/../shadows.md).
- The definition of scene entities and their transformation matrices: see [../../../entities.md](/../../../entities.md).
- The specific shader source code used for depth rendering: see [shaders/embedded-shaders.ts](/shaders/embedded-shaders.ts).

## How it works
### Initializing the Pass
1. The `ShadowAtlasPass` constructor is called, creating a `RenderTarget` for the shadow atlas using `createAtlas(SHADOW_ATLAS_SIZE)`.
2. Six different `CasterProgram` instances (`plain`, `skinned`, `instanced`, `instancedCut`, `plainCut`, `skinnedCut`) are initialized using `ShadowAtlasPass.casterProgram` for different rendering modes.
3. A Uniform Buffer Object (`ubo`) is created and initialized to hold shadow uniform data.

### Rendering Shadow Depth
1. The `render(plan, casters)` method is the entry point. It first checks if the atlas size needs updating based on `plan.atlasSize` and invalidates the cache if necessary.
2. It determines which casters have changed state using `casterChanges(casters)`, which updates the internal `casters` map.
3. It calculates which views are dirty using `isDirty(index, view.light, view.matrix, changes)`.
4. If any views are dirty, the atlas is bound, and rendering begins:
    a. Scissor and Depth testing are enabled, with `gl.cullFace(gl.FRONT)` set to reduce shadow acne.
    b. For each dirty view, the viewport and scissor are set to the view's rectangle (`view.rect`).
    c. Frustum planes are calculated for the view using `Culling.frustumPlanes`.
    d. Each caster is iterated over; if it is within the view's frustum, `drawDepth(entity, view.matrix)` is called to render its depth.
    e. The view's state is cached in `this.cache`.
5. After drawing, the atlas is unbound, and the shadow data is packed into the UBO using `ShadowPlanner.pack` and uploaded to the GPU via `gl.bufferSubData`.

### Drawing a Single Depth Map
1. `drawDepth(entity, lightMatrix)` determines the correct `CasterProgram` based on the entity's renderer type (plain, skinned, instanced, etc.).
2. The model matrix is calculated by multiplying the light matrix and the entity's draw matrix.
3. Vertex attributes (position, UV, joint data) are bound and configured based on the caster type.
4. If the caster is instanced, `Instancing.bind` is used to draw multiple instances; otherwise, `gl.drawElements` is used.

## Changing it
### Changing Shadow Filtering
1. Modify the `filter` property in `ShadowAtlasPass` to a different `ShadowFilter` enum value (e.g., `ShadowFilter.Harder`).
2. Update the call to `ShadowPlanner.pack` within `render` to reflect the new filter if necessary.

### Modifying Caster State Tracking
1. Change the logic within `casterChanges(casters)` to include or exclude specific properties (e.g., `renderer?.deformationVersion`) when determining if a caster state is considered "the same."
2. If you change what constitutes a "change," you must also update the logic in `isDirty` to correctly interpret the new state.

### Adjusting Atlas Size
1. Change the constant `SHADOW_ATLAS_SIZE` in `../shadows.ts` (or where it is defined).
2. If the change is dynamic, modify the check in `render` to use a different source for the size, potentially requiring changes to how `plan.atlasSize` is populated upstream.

## Contracts & pitfalls
- The `casterChanges` method assumes that `renderer?.deformationVersion` is the authoritative source for caster state versioning; if this source changes, the cache invalidation will break.
- The rendering loop relies heavily on `gl.cullFace(gl.FRONT)` being active during depth rendering to minimize shadow acne; disabling this without adjusting depth testing will result in artifacts.
- The `casterChanges` method deletes entities from `this.casters` if they are not seen in the current frame, meaning entities that stop casting shadows are removed from the state map.
- The `ShadowAtlasPass.equal` static method assumes matrices are always 16-element `Float32Array`s; inputs must conform to this structure.

## Configuration
No configuration.
