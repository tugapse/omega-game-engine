# SceneCopy (`src/core/render/scene-copy.ts`)

This file manages a snapshot of a view's rendered output, providing a copy of color and depth buffers that transparent surfaces can read while the original view continues to draw.

## Look here to
- How to capture the current rendering state for transparent geometry to read?
- What are the texture units used for the scene copy color and depth?
- How do I release the resources held by the `SceneCopy` instance?
- Where is the quarter-sized depth buffer created and used?

## Not here
- The definition of `RenderTarget`: See [./render-target.md](/src/core/render/render-target.md).
- The specific rendering logic that triggers the capture: This class is used by views that implement `RendererBehaviour.readsScene`.

## How it works
### Capturing the Scene Copy
1. `capture(source: RenderTarget)` is called, taking the `source` view's target.
2. `targetLike(source)` ensures a primary color/depth copy (`this.target`) exists and is sized correctly based on `source`.
3. `gl.blitFramebuffer` copies the color and depth from `source.framebuffer` to `copy.framebuffer` (the primary copy).
4. A smaller depth buffer (`this.small`) is created or resized to 1/4th the size of the source.
5. A second `gl.blitFramebuffer` copies only the depth buffer from the primary copy to the small depth buffer.
6. `source.bind()` restores the original target's binding.
7. The primary copy's color and depth textures are bound to specific texture units (`SCENE_COPY_UNITS`).
8. The small depth texture is bound to its specific texture unit (`SCENE_COPY_UNITS.smallDepth`).

### Resource Cleanup
1. `dispose()` is called to release the textures associated with `this.target` and `this.small`.

## Changing it
### Adjusting the Depth Buffer Scaling Factor
1. Modify the `SMALLER` constant to change the downsampling ratio for the small depth buffer.
2. Update the call to `small.resize` within `capture` to reflect the new scaling logic if necessary.

### Changing Texture Unit Assignments
1. Modify the `SCENE_COPY_UNITS` object to change which texture units are used for color, depth, or small depth.
2. Update the `gl.activeTexture` and `gl.bindTexture` calls within `capture` to match the new unit assignments.

## Contracts & pitfalls
- The `capture` method assumes the `source` target has a depth texture available for the initial blit.
- The `targetLike` method automatically disposes of the existing `this.target` if the color reference changes before creating a new one.
- The small depth buffer is always a quarter the size of the source, controlled by `SMALLER`.
- The `dispose()` method must be called explicitly to prevent texture memory leaks.

## Configuration
No configuration.
