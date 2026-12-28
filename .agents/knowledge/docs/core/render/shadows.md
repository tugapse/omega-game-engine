# ShadowPlanner (`src/core/render/shadows.ts`)

This file defines the structure, constants, and logic for planning which lights cast shadows, where their depth views are placed within a shadow atlas, and calculating the necessary matrices for rendering.

## Look here to
- How to change the maximum number of directional, spot, or point lights that can cast shadows per frame?
- Where is the logic to select the nearest lights to the camera for shadow casting?
- How to adjust the size of the shadow atlas or the individual tiles?
- What are the required inputs (`Light[]`, `vec3`, `ShadowPlanOptions`) for `ShadowPlanner.plan`?
- How to pack the calculated `ShadowPlan` into the `ShadowsBlock` data structure for the shader?

## Not here
- The actual rendering pass that draws the views into the atlas is handled by the ShadowAtlasPass.
- The specific implementation details of light matrices (e.g., `ShadowMatrices.directional`) are in related files like [entities/lights/directional-light.md](/entities/lights/directional-light.md).
- The definition of `Light` properties like `shadowStrength` or `shadowDepthBias` are in [entities/lights/light.md](/entities/lights/light.md).

## How it works
### Planning Shadow Views
1. `ShadowPlanner.plan` filters all lights to find those where `l.castShadows` is true.
2. It uses `nearest` helper functions to select the top N lights for each type (Directional, Spot, Point) based on proximity to the `eye` vector, respecting the budget defined in `ShadowPlanOptions` or `SHADOW_BUDGET`.
3. For each selected light, it calculates the required view matrices using `ShadowMatrices.directional`, `ShadowMatrices.spot`, or `ShadowMatrices.point`.
4. It determines the appropriate `AtlasRect` for each view using `ATLAS_TILES` and scaling it if `options.atlasSize` differs from `SHADOW_ATLAS_SIZE` via `scaledTile`.
5. It calls `addSlot` to populate the `ShadowPlan`, which records the view matrices, atlas rectangles, and slot metadata.

### Packing Shadow Data
1. `ShadowPlanner.pack` takes a `ShadowPlan` and converts it into a `Float32Array` matching the `SHADOWS_LAYOUT` structure.
2. It iterates over `plan.views`, setting the light matrices (`mat4`) and atlas coordinates (`rect`) into the data buffer.
3. It iterates over `plan.slots`, setting per-slot parameters like `texelSize`, `perspective`, and light-specific biases/strengths.
4. Finally, it sets global atlas parameters (e.g., `1 / atlasSize`, `filter`, `enabled`) in the `atlas` section of the buffer.

## Changing it
### Adjusting Light Budget
1. Modify `SHADOW_BUDGET` constants at the top of the file to change the maximum number of lights per type.
2. If the change affects the tile layout, update the corresponding entries in `ATLAS_TILES` to ensure the new budget fits the defined pixel space.
3. If the change requires a different overall atlas size, update `SHADOW_ATLAS_SIZE` and potentially adjust tile scaling logic if necessary.

### Changing Shadow Atlas Size
1. Modify `SHADOW_ATLAS_SIZE`.
2. If this value changes, the `scaledTile` function will automatically scale all defined `ATLAS_TILES` based on the new ratio.
3. Ensure that the `ShadowsBlock` layout (`SHADOWS_LAYOUT`) accommodates the new size if the underlying structure depends on it (though the layout indices are based on counts, not size).

## Contracts & pitfalls
- The `ATLAS_TILES` layout is fixed and assumes a specific arrangement of light types (Directional first, then Spot, then Point). Changing the budget without updating this layout will cause rendering errors.
- The `ShadowPlanner.plan` function sorts lights by scene index (`lights.indexOf(a.l)`) for slot assignment, not by distance, which is critical for cache coherence.
- The `texelSize` calculation in `addSlot` relies on the relationship between the light's FOV/distance and the calculated `rect.size` in world units.
- The `SHADOWS_LAYOUT` indices are tightly coupled to `MAX_SHADOW_VIEWS` and `MAX_SHADOW_SLOTS`; modifying the budget constants requires recalculating these indices.

## Configuration
No configuration.
