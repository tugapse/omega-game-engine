# ShadowPlanner (`src/core/render/shadows.ts`)

This file defines the structure, planning logic, and packing mechanism for generating shadow maps across multiple lights into a single atlas texture for rendering.

## Look here to
- determine the maximum number of shadowed lights supported by the current configuration
- find out how to adjust the shadow atlas size or light budget
- understand how a `ShadowPlan` is generated from scene lights and camera position
- see how the final `ShadowPlan` is converted into the `ShadowsBlock` data structure for the shader
- modify the default tile layout used for directional, spot, or point lights

## Not here
- the definition of individual light types: see [entities/lights/directional-light.md](/entities/lights/directional-light.md), [entities/lights/light.md](/entities/lights/light.md), etc.
- the definition of light entity types: see [enums/entity-type.enum.md](/enums/entity-type.enum.md).
- the logic for drawing the shadow views into the atlas: this is handled by the `ShadowAtlasPass`.

## How it works
### Generating the Shadow Plan
1. Filter all lights to select only those where `l.castShadows` is true.
2. For each light type (Directional, Spot, Point), select the required number of lights (`SHADOW_BUDGET` or `options.budget`) by finding the nearest lights to the camera (`eye`).
3. The selected lights are sorted by their original index in the scene list (`lights.indexOf(a.l)`) to ensure consistent tile placement, overriding distance sorting.
4. For each selected light, calculate its required view matrices using `ShadowMatrices.directional`, `ShadowMatrices.spot`, or `ShadowMatrices.point`.
5. Determine the appropriate `AtlasRect` for the light's views using `ATLAS_TILES` and scaling it if `options.atlasSize` differs from `SHADOW_ATLAS_SIZE`.
6. The `addSlot` helper function populates the `ShadowPlan` by recording the light, its view count, the matrices, and the atlas coordinates.
7. The final `ShadowPlan` is returned.

### Packing the Shadow Plan
1. Initialize a `Float32Array` buffer based on the `SHADOWS_LAYOUT` size.
2. Iterate through all `ShadowView`s in the `ShadowPlan.views`, setting the matrix data and the normalized atlas coordinates (`x`, `y`, `size`) into the buffer.
3. Iterate through all `ShadowSlot`s in the `ShadowPlan.slots`, setting the texel size, perspective flag, and the light's shadow strength/bias values into the buffer.
4. Set global atlas parameters (inverse size, filter, enabled status) at the end of the buffer.
5. The populated `Float32Array` is returned.

## Changing it
### Adjusting the Light Budget
1. Modify `SHADOW_BUDGET` constants at the top of the file to change the default number of directional, spot, or point lights rendered.
2. If changing the budget significantly, review `ATLAS_TILES` to ensure the hardcoded tile placements still accommodate the new maximum counts.
3. If the new budget exceeds the physical capacity, consider increasing `SHADOW_ATLAS_SIZE` and updating the scaling logic in `scaledTile`.

### Changing the Tile Layout
1. Modify the `ATLAS_TILES` object to change the pixel coordinates (`x`, `y`, `size`) for directional, spot, or point light slots.
2. If changing the layout, ensure the new coordinates respect the `SHADOW_ATLAS_SIZE` and that the new tile positions do not overlap in a way that breaks the rendering pipeline's assumptions.

## Contracts & pitfalls
- The `ATLAS_TILES` layout is fixed for the default budget; changing it requires careful verification that the new layout is compatible with the shader's expected indexing.
- The `ShadowPlanner.plan` function sorts lights by scene index (`lights.indexOf(a.l)`) for tile placement, which must be respected if consistent tile layout across frames is required.
- The `ShadowsBlock` layout (`SHADOWS_LAYOUT`) dictates the exact memory offsets; changes here require updating the packing logic in `ShadowPlanner.pack`.
- The `texelSize` calculation in `addSlot` relies on the light's properties and the calculated `rect.size`; incorrect light parameters will lead to incorrect depth bias application in the shader.

## Configuration
No configuration.
