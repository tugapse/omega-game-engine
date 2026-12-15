# Shadow Atlas Planning (`src/core/render/shadows.ts`)

This file defines the structures and logic for planning which lights cast shadows, where their depth views are placed within a shadow atlas, and calculates the necessary matrices for rendering.

## Look here to
- determine the maximum number of shadow views allowed by the current configuration
- find the function to calculate the orthographic matrix for a directional light, ensuring texel snapping
- see how the shadow atlas layout (`ATLAS_TILES`) is scaled based on `atlasSize`
- understand the flow for selecting the nearest lights for directional, spot, and point light shadows
- find the `ShadowPlanOptions` required to configure the shadow planning process
- locate the `packShadows` function to see how the plan is converted into GPU buffer data

## Not here
- The actual rendering pass that uses the generated shadow views and matrices is handled by the ShadowAtlasPass.
- The definition of light properties like `shadowStrength` or `shadowDepthBias` resides in the light entity definitions ([entities/lights/light.md](/entities/lights/light.md)).
- The specific geometry or rendering pipeline that consumes the `ShadowPlan` is external to this module.

## How it works
### Planning Shadows
1. `planShadows` is called with scene lights, camera position (`eye`), and `options`.
2. It filters lights to find `casters` (those with `l.castShadows`).
3. It uses `nearest` helper functions to select the top N lights for each type (Directional, Spot, Point), prioritizing nearest lights but maintaining scene order.
4. For each selected light type:
    a. A tile rectangle is retrieved from `ATLAS_TILES` and scaled using `scaledTile` based on `options.atlasSize`.
    b. The appropriate matrix is calculated: `directionalMatrix` for directional lights, `spotMatrix` for spot lights, or `pointMatrices` for point lights (which generates 6 matrices).
    c. `addSlot` is called to register the light, its views, and its placement in the `ShadowPlan` structure.
5. The resulting `ShadowPlan` is returned.

### Packing Shadow Data
1. `packShadows` takes a `ShadowPlan` and an `enabled` flag.
2. It initializes a `Float32Array` buffer according to the `SHADOWS_LAYOUT` structure.
3. It iterates through `plan.views`, setting the light matrices and atlas UV coordinates (`rect`) into the buffer.
4. It iterates through `plan.slots`, setting light-specific parameters like `texelSize`, `perspective`, and biases into the buffer.
5. Finally, it sets global atlas parameters (size inverse, filter, enabled state) in the buffer.

## Changing it
### Adjusting the Shadow Atlas Size
1. Modify the `SHADOW_ATLAS_SIZE` constant or pass a different value via `ShadowPlanOptions.atlasSize`.
2. If changing the size, ensure that the `ATLAS_TILES` definitions are correctly interpreted by `scaledTile` to maintain intended relative placement.

### Changing Shadow Budget Limits
1. Modify the `SHADOW_BUDGET` constant to change the default number of shadowed lights per type.
2. If overriding budget per frame, adjust the `options.budget` object passed to `planShadows`.

### Modifying Point Light Face Rendering
1. Change the `POINT_FACE_FOV_DEGREES` constant to alter the FOV used for point light shadow views.
2. This affects the calculation within `pointMatrices` and the `texelSize` calculation in `planShadows`.

## Contracts & pitfalls
- The `ATLAS_TILES` layout is fixed and assumes a specific arrangement of directional, spot, and point light slots; changing the budget requires careful re-mapping of these tiles.
- `directionalMatrix` performs a snap operation to ensure world origin aligns with texel corners, which is critical for preventing shadow shimmering.
- `planShadows` sorts lights by scene index (`lights.indexOf(a.l)`) after determining nearest lights, meaning the order in the final `ShadowPlan` is scene order, not distance order.
- The `SHADOWS_LAYOUT` defines the exact memory layout for the GPU buffer; changes here require corresponding updates in `packShadows`.

## Configuration
No configuration.
