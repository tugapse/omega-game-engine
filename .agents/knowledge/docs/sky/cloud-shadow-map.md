# CloudShadowMap (`src/sky/cloud-shadow-map.ts`)

This file manages the rendering and retrieval of the shadow cast by atmospheric clouds onto the ground plane, utilizing a dedicated framebuffer texture.

## Look here to
- determine if the cloud shadow map needs to be re-rendered based on cloud movement or shape changes
- find the constant `CLOUD_SHADOW_LAYER` used for attaching the shadow texture
- understand how the shadow strength is calculated based on sun height using `CloudShadowMap.strength`
- see the logic for determining the shadow map's center point (`this.middle`) when re-rendering is triggered
- check the conditions under which `CloudShadowMap.update` returns `null`
- find the required WebGL extension for floating-point framebuffer attachments

## Not here
- The definition of the `SceneFog` object used as a key for caching shadows ([core/scene-fog.ts](/core/scene-fog.md)).
- The implementation details of the `FullscreenProgram` used for rendering ([core/render/fullscreen-program.ts](/core/render/fullscreen-program.md)).
- The specific GLSL shader source for the shadow map ([shaders/shader-sources.ts](/shaders/shader-sources.ts)).
- The `CloudMap` binding logic ([./cloud-map.ts](/./cloud-map.ts)).

## How it works
### Calculating Shadow Strength and Slope
1. `CloudShadowMap.strength(sunHeight, shadows)` calculates the shadow darkness by multiplying `shadows` by `Smooth.step(0.03, LOWEST, sunHeight)`.
2. `CloudShadowMap.slope(sun)` calculates the shadow slope vector by dividing the sun's X and Z components by the maximum of sun's Y or `LOWEST`.

### Updating and Rendering the Cloud Shadow Map
1. `CloudShadowMap.update` first calculates `strength` and checks if `strength <= 0` or if `this.works` is false; if so, it returns `null`.
2. It calculates `origin` and `wanted` coordinates based on the sun's slope and camera/cloud positions.
3. It calls `this.fits(wanted, shape, move)` to check if the current state matches the required state for the existing map.
4. If `this.fits` returns false (a redraw is needed):
    a. It calculates the new `this.middle` by rounding `wanted` coordinates based on `SIDE / PICTURES_SIZE`.
    b. It updates `this.shape` and `this.change`.
    c. It calls `this.draw(pictures, shape, move)` to render the shadow map.
5. If the map is valid (`this.works` is true), it returns a `CloudShadow` object containing the calculated `place` and `sun`.

### Attaching the Framebuffer Target
1. `this.attach(pictures)` is called if `this.target` is null.
2. It checks for `EXT_color_buffer_float` extension.
3. It creates a new framebuffer (`this.target`) and attaches the provided `pictures` texture to `CLOUD_SHADOW_LAYER`.
4. It returns true only if `gl.checkFramebufferStatus` confirms the framebuffer is complete.

## Changing it
### Adjusting Shadow Map Resolution or Layer
1. Modify the constant `SIDE` or `PICTURES_SIZE` in `./atmosphere-texture.ts` (or related constants).
2. If changing `SIDE`, ensure the calculation of `STRAY` (`SIDE / 16`) is updated if the intended relationship changes.
3. If changing the layer, update `CLOUD_SHADOW_LAYER` constant.

### Modifying Shadow Calculation Logic
1. Adjust the threshold `LOWEST` (currently 0.2) or the step range in `CloudShadowMap.strength` to change how quickly shadows fade near the horizon.
2. Modify the logic within `CloudShadowMap.slope` if the relationship between sun vector components and shadow slope needs alteration.

## Contracts & pitfalls
- The `CloudShadowMap` relies on the `SceneFog` object being stable for its cache keys (`shadows` WeakMap).
- The `update` method assumes that if `this.fits` is false, a redraw is necessary, and it calculates the new `this.middle` based on the current `wanted` coordinates.
- The `draw` method requires the `pictures` texture to support floating-point attachments via `EXT_color_buffer_float` when `this.target` is null.
- The `CloudShadow` returned by `update` uses `1 / SIDE` for the Z component of `place`, which is a fixed scaling factor.

## Configuration
No configuration.
