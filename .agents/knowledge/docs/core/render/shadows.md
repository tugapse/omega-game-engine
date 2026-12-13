# Shadow Atlas Planning (`src/core/render/shadows.ts`)

This file manages the planning, layout, and matrix generation for all shadow maps used in the rendering pipeline, determining which lights cast shadows and where their depth views reside within a shared atlas.

## Look here to
- determine the maximum number of shadowed lights allowed per type (directional, spot, point)
- find the function to generate the projection matrix for a directional light, ensuring texel snapping
- understand how the atlas layout is calculated based on `SHADOW_ATLAS_SIZE`
- see how the `ShadowPlan` structure is populated from a list of active lights
- find the constants defining the fixed tile layout for the default shadow atlas
- learn how to pack the final `ShadowPlan` data into the `ShadowsBlock` UBO format

## Not here
- The actual drawing of the depth views into the atlas: handled by the ShadowAtlasPass.
- The definition of light properties like `shadowStrength` or `shadowDepthBias`: found in [entities/lights/light.md](/entities/lights/light.md).
- The specific geometry or entity casting shadows: determined by checking `l.castShadows` on the `Light` entity.
- The camera position used for projection: passed in as the `eye` vector to `planShadows`.

## How it works
### Planning Shadow Views
1. `planShadows` filters all input `lights` to find those where `l.castShadows` is true.
2. It selects the required number of lights for each type (directional, spot, point) using `nearest`, which prioritizes lights closest to the `eye` but maintains scene order.
3. For each selected light, the appropriate matrix function is called:
    - Directional lights use `directionalMatrix` to generate an orthographic projection matrix, which is then scaled to the atlas tile size.
    - Spot lights use `spotMatrix` to generate a perspective matrix based on the light's cone and range.
    - Point lights use `pointMatrices` to generate six separate perspective matrices, one for each cube face, using `CUBE_FACES`.
4. The `addSlot` helper function records the light, its view count, and its view matrices into the `ShadowPlan` structure, mapping the light to its slot index via `plan.slotOf`.
5. Finally, `packShadows` takes the resulting `ShadowPlan` and serializes all matrices and metadata into a `Float32Array` matching the `SHADOWS_LAYOUT` structure for GPU consumption.

### Generating Directional Matrix
1. `directionalMatrix` calculates the view matrix using `mat4.lookAt` centered on the `eye` position, looking along the light's `direction`.
2. It generates an orthographic projection matrix using `mat4.ortho`.
3. The resulting matrix is adjusted by a translation derived from the world origin's position relative to the tile size (`tileSize`) to ensure shadow edges align with texel corners (snapping).

### Generating Point Light Matrices
1. `pointMatrices` iterates over the predefined `CUBE_FACES`.
2. For each face, it calculates a target direction and generates a perspective matrix using `mat4.lookAt` and `mat4.perspective` with a fixed FOV (`POINT_FACE_FOV_DEGREES`).

## Changing it
### Adjusting Shadow Budget Limits
1. Modify the constants `SHADOW_BUDGET` or `SHADOW_ATLAS_SIZE` in `src/core/render/shadows.ts`.
2. If changing `SHADOW_ATLAS_SIZE`, ensure `ATLAS_TILES` definitions are consistent or update the scaling logic in `scaledTile`.
3. If changing budgets, update the logic within `planShadows` where `spotBudget` and `pointBudget` are calculated, ensuring they respect `SHADOW_BUDGET`.

### Changing Directional Light Projection Behavior
1. Modify `directionalMatrix` to change the projection type (e.g., from orthographic to perspective) or alter the snapping logic.
2. If changing the projection, verify that `directionalDepthRange` provides a sensible far plane for the new projection type.
3. Update the texel size calculation in `planShadows` for directional lights if the projection changes.

## Contracts & pitfalls
- The `ATLAS_TILES` layout is fixed for the default `SHADOW_ATLAS_SIZE` (4096x4096); changing this requires updating all tile definitions and potentially the scaling logic.
- The `packShadows` function relies heavily on the `SHADOWS_LAYOUT` constants; any change to the underlying GPU buffer structure requires updating this layout definition.
- The `nearest` function sorts by distance to the camera (`eye`) but then re-sorts by the original index in the `lights` array, meaning the final order in the plan is determined by scene/light registration order, not distance.
- The `texelSize` calculation in `planShadows` assumes specific geometric relationships between the light's range/FOV and the tile size; incorrect assumptions here lead to shadow artifacts.

## Configuration
No configuration.
