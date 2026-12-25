# Shadows2DArea (`src/sprites/shadows-2d/shadows-2d-area.ts`)

This file defines geometric structures (`Area2D`, `ShadowLight2D`) and utility methods within the `Shadows2DArea` class for calculating the bounding area required to capture 2D shadows cast by lights.

## Look here to
- calculate the total area needed to encompass a camera view and all casting lights
- determine the world coordinates of the area visible to the camera given its center, height, and aspect ratio
- convert a world unit `Area2D` into pixel dimensions based on a specified long side length
- find the required bounding box for a shadow mask given a camera view and a list of lights

## Not here
- The definition of a `ShadowLight2D` structure is provided here, but its usage context is elsewhere.
- The specific implementation details of the camera projection or rendering pipeline are not present.

## How it works
### Calculating the Shadow Mask Area
1. Call `Shadows2DArea.around(view, lights)`:
    a. Iterate through `lights` to find the maximum `light.range`, setting this as `margin`.
    b. Calculate margins for X and Y: `mx = Math.min(margin, view.width)` and `my = Math.min(margin, view.height)`.
    c. Return a new `Area2D` with adjusted coordinates and dimensions: `x: view.x - mx`, `y: view.y - my`, `width: view.width + 2 * mx`, `height: view.height + 2 * my`.

### Determining the View Area
1. Call `Shadows2DArea.view(centerX, centerY, halfHeight, aspect)`:
    a. Calculate `halfWidth` using `halfHeight` and `aspect`.
    b. Return a new `Area2D` representing the view boundaries: `x: centerX - halfWidth`, `y: centerY - halfHeight`, `width: 2 * halfWidth`, `height: 2 * halfHeight`.

### Converting Area to Pixels
1. Call `Shadows2DArea.pixels(area, longSide)`:
    a. Calculate the aspect ratio: `ratio = area.width / Math.max(area.height, 1e-6)`.
    b. If `ratio >= 1`, return `[longSide, Math.max(1, Math.round(longSide / ratio))]`.
    c. Otherwise, return `[Math.max(1, Math.round(longSide * ratio)), longSide]`.

## Changing it
### Adjusting Shadow Margin Calculation
1. Modify the logic inside `Shadows2DArea.around` to change how `margin` is calculated from `lights`.
2. Ensure the constraints on `mx` and `my` (`Math.min(margin, view.width/height)`) remain consistent with the desired bounding behavior.

### Changing View Projection Behavior
1. Modify `Shadows2DArea.view` to alter how `halfWidth` is derived from `halfHeight` and `aspect`.
2. Verify that the resulting `Area2D` correctly represents the camera's field of view in world units.

## Contracts & pitfalls
- The `Area2D` structure assumes world units for its coordinates and dimensions.
- `Shadows2DArea.around` relies on `light.range` being the relevant metric for determining the required padding around the view.
- `Shadows2DArea.pixels` assumes that `area.height` will not be zero when calculating the ratio, using `Math.max(area.height, 1e-6)` as a safeguard.

## Configuration
No configuration.
