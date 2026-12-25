# ShadowCasters (`src/core/render/shadow-casters.ts`)

This file determines which `SceneEntity` objects are relevant for shadow rendering by filtering entities based on their rendering capabilities and visibility within light frustums.

## Look here to
- How do I select only the entities that are configured to cast shadows?
- What is the process for determining which casters are visible within a light's view?
- Where is the logic to check if an entity's bounds intersect a light's view frustum?
- How can I modify the criteria for excluding the `RenderLayer.SKYBOX`?

## Not here
- The definition of `RendererBehaviour` methods like `castShadows` or `prepareShadows` ([behaviours/renderer/renderer-behaviour.md]).
- The structure or definition of `SceneEntity` ([entities/entity.md]).
- The definition of `RenderLayer` values ([enums/render-layer.enum.md]).

## How it works
### Filtering initial shadow casters
1. `ShadowCasters.among(entities)` filters the input `entities`.
2. An entity is included if it is active and visible (`e.active && e.show`).
3. The entity must possess a `RendererBehaviour` (`!!r`).
4. The `RendererBehaviour` must have `r.castShadows` set to true.
5. The entity's `renderLayer` must not be `RenderLayer.SKYBOX`.

### Determining reaching casters
1. `ShadowCasters.reaching(casters, views, eye)` takes the initial casters, the light view matrices (`views`), and the camera position (`eye`).
2. For each view matrix in `views`, the corresponding frustum planes are calculated using `Culling.frustumPlanes`.
3. The function filters the `casters` based on the following criteria:
    a. The entity must have a `RendererBehaviour`.
    b. `renderer.prepareShadows(frustums, eye)` is called, and the resulting `renderer.isEmpty` must be false.
    c. The entity's world bounds must either not be within the defined `bounds` OR at least one frustum plane must contain the entity's bounds (`Culling.sphereInFrustum`).

## Changing it
### Adjusting the initial shadow caster selection
1. Modify the condition in `ShadowCasters.among` to change the criteria for including an entity (e.g., checking a different property on `RendererBehaviour`).
2. If changing the exclusion of `RenderLayer.SKYBOX`, ensure the logic in `ShadowCasters.among` is updated.

### Modifying the frustum intersection logic
1. Change the `bounds` constant definition if the default sphere used for bounding checks needs to change.
2. Alter the logic inside `ShadowCasters.reaching` to change how the intersection check is performed (e.g., changing the reliance on `Culling.sphereInFrustum`).

## Contracts & pitfalls
- `Culling.sphere()` defines the default bounds used for intersection checks; changing this affects the default behavior of `reaching`.
- `ShadowCasters.reaching` relies on `renderer.prepareShadows` correctly populating `renderer.isEmpty` based on the provided frustums and eye position.
- The filtering in `ShadowCasters.among` assumes that if an entity lacks a `RendererBehaviour`, it cannot cast shadows.

## Configuration
No configuration.
