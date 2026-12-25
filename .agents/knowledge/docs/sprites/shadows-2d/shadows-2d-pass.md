# Shadows2DPass (`sprites/shadows-2d/shadows-2d-pass.ts`)

This class manages the entire 2D shadow rendering pipeline, first rendering an occlusion mask based on shadow-casting entities, and then setting up the state for subsequent lighting passes.

## Look here to
- How to trigger the 2D shadow rendering pass for the current frame.
- Where to find the list of entities that are set to cast 2D shadows.
- How to modify the rendering context (WebGL2RenderingContext) used by the pass.
- How to ensure the shadow mask rendering is correctly initialized or resized.
- What parameters define the area used for shadow projection (`Shadows2DArea`).

## Not here
- The definition of a light source: see [entities/lights/light.ts](/entities/lights/light.md).
- The structure of a camera: see [entities/camera.ts](/entities/camera.md).
- The definition of a renderable entity: see [entities/index.ts](/index.md).
- The specific shader source code used for occlusion: see [shaders/embedded-shaders.ts](/shaders/embedded-shaders.md).

## How it works
### Rendering the Shadow Mask
1. `Shadows2DPass.render` is called with `objects`, `lights`, and `camera`.
2. `Shadows2DState.off()` is called to reset the state.
3. `Shadows2DLights.strengths(lights)` calculates shadow strengths, and if no casting lights exist, the function returns early.
4. `Shadows2DPass.casters(objects)` filters `objects` to find entities whose renderers implement `castShadows2D`. If none are found, the function returns early.
5. The camera's world position and derived half-height are calculated based on `camera.cameraType`.
6. `Shadows2DArea.around` calculates the necessary shadow area using the camera view and casting light strengths.
7. `Shadows2DArea.pixels` converts this area into pixel dimensions (`width`, `height`) based on `MASK_SIZE`.
8. The internal `RenderTarget` is initialized or resized using `this.target(width, height)`.
9. The internal `OccluderProgram` is initialized or retrieved using `this.program()`.
10. The rendering context is configured: framebuffer is bound to the `target`, viewport is set, depth/culling are disabled, and blending is set to `gl.MAX`.
11. The projection matrix (`this._area`) is set using `mat4.ortho` based on the calculated area.
12. The loop iterates over `casters`, calling `this.draw` for each one.
13. After drawing, blending is reset, depth testing is re-enabled, and the framebuffer is restored to the previous state.
14. Finally, `Shadows2DState` is updated with the resulting texture, area, and light strengths.

### Drawing a Single Caster
1. `this.draw` is called for a specific caster.
2. `renderer.beforeRender()` is executed.
3. Vertex buffers for position are bound, and attributes are enabled.
4. If the renderer has a texture, UV buffers are bound, texture is bound to TEXTURE0, and UV scale/offset uniforms are set.
5. The `textured` flag is set based on texture availability.
6. The entity's world matrix is set via `program.world`.
7. Index buffers are bound, and `gl.drawElements` executes the draw call.
8. Vertex attributes are disabled.

## Changing it
### Changing the Shadow Mask Resolution
1. Modify the constant `MASK_SIZE` at the top of the file to change the resolution of the occlusion mask.
2. This change will automatically affect the `width` and `height` calculated in `render`, triggering a resize of the internal `RenderTarget` if necessary.

### Modifying Caster Selection Logic
1. Modify the `Shadows2DPass.casters` static method.
2. Adjust the condition `renderer.castShadows2D` or the type checks (`instanceof SpriteRendererBehaviour || ...`) to include or exclude specific renderer types from casting shadows.

### Altering Shadow Projection Parameters
1. Modify the calculation of `halfHeight` within `render` to change how the vertical extent of the shadow area is determined based on the camera type or position.
2. This affects the input to `Shadows2DArea.around` and thus the final projection matrix set via `mat4.ortho`.

## Contracts & pitfalls
- The `render` method assumes that the `WebGL2RenderingContext` (`this._gl`) is valid and capable of handling the required WebGL operations.
- The `OccluderProgram` relies on specific uniform names (`u_area`, `u_worldMatrix`, etc.) which must match the shaders defined in [shaders/embedded-shaders.ts](/shaders/embedded-shaders.md).
- The `render` method relies on `Shadows2DState` being correctly managed by other systems to ensure the resulting texture and area are available for the next rendering stage.
- The `draw` method assumes that if `renderer.material` exists, it contains `uvScale` and `uvOffset` properties with `x` and `y` components.

## Configuration
No configuration.
