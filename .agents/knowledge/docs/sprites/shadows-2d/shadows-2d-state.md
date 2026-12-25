# Shadows2DState (`src/sprites/shadows-2d/shadows-2d-state.ts`)

This file manages the global state required for 2D shadow rendering, including enabling the shadow pass, holding the shadow mask texture, and storing occlusion data for point and spot lights.

## Look here to
- How do I enable or disable shadow detection for 2D renderers this frame?
- Where is the occlusion mask texture referenced by the sprite shader?
- How do I update the occlusion values for point or spot lights?
- What is the default bounding box used for the shadow area?

## Not here
- The definition of the light limits: found in [core/render/lights-ubo.md](/core/render/lights-ubo.md).
- The implementation of the area used for shadow calculations: found in ./shadows-2d-area.md.

## How it works
### Initial State Setup
1. The `Shadows2DState` class is initialized with `on` set to `false`.
2. Static arrays (`point` and `spot`) are initialized to hold occlusion data up to `MAX_POINT_LIGHTS` and `MAX_SPOT_LIGHTS` respectively.
3. The static `area` is initialized to a unit box (0, 0, 1, 1).

### Disabling Shadows
1. Calling `Shadows2DState.off()` sets the static `on` flag to `false`, effectively disabling shadow lookups for the current frame.

## Changing it
### Modifying Light Occlusion Data
1. Update the values in `Shadows2DState.point` or `Shadows2DState.spot` before the scene draw pass.
2. Ensure the calling code respects the size limits defined by `MAX_POINT_LIGHTS` and `MAX_SPOT_LIGHTS` from [core/render/lights-ubo.md](/core/render/lights-ubo.md).

## Contracts & pitfalls
- The `texture` must be set by `Shadows2DPass` before the scene is drawn for the sprite shader to read the mask.
- The static `area` defaults to a unit box; any change requires explicit setting of `x`, `y`, `width`, and `height`.
- The static `on` flag controls the entire shadow lookup mechanism for the frame.

## Configuration
No configuration.
