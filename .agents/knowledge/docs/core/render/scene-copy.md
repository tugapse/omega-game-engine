# SceneCopy (`src/core/render/scene-copy.ts`)

This file manages a snapshot of a rendered scene's color and depth buffers, allowing transparent surfaces to read what is behind them during subsequent rendering passes.

## Look here to
- How to capture the current view's rendered output for use by transparent meshes
- Where to find the texture units used for binding the scene copy during rendering
- How to clean up the resources held by a `SceneCopy` instance
- How to ensure the scene copy is generated correctly when the source target has samples

## Not here
- The definition of `RenderTarget`: See [core/render/render-target.md](/core/render/render-target.md).
- The specific texture unit constants: Defined in `SCENE_COPY_UNITS`.

## How it works
### Capturing the Scene Copy
1. The `capture(source: RenderTarget)` method is called on a `SceneCopy` instance, taking the `source` view's target.
2. It determines the copy: if `source.samples` is true, `SceneCopy.resolved(source)` is used; otherwise, `this.duplicate(source)` is called.
3. A small depth target (`small`) is ensured and resized based on the source dimensions divided by `SMALLER` (4).
4. Framebuffers are bound: `copy.framebuffer` is bound for reading, and `small.framebuffer` is bound for drawing.
5. `gl.blitFramebuffer` copies the depth buffer from `copy` to `small`.
6. The original `source.bind()` is called to restore its binding.
7. Textures are bound to specific texture units (`SCENE_COPY_UNITS`) for color, depth, and small depth.

### Duplicating the Source Target
1. `duplicate(source: RenderTarget)` is called if the source target does not have samples.
2. A `RenderTarget` copy is created or retrieved via `this.targetLike(source)`.
3. Framebuffers are bound: `source.framebuffer` for reading, `copy.framebuffer` for drawing.
4. `gl.blitFramebuffer` copies both color and depth buffers from `source` to the copy.

## Changing it
### Adjusting the Depth Scaling Factor
1. Modify the `SMALLER` constant in `src/core/render/scene-copy.ts`.
2. Update the corresponding resize logic in `capture()` to reflect the new scaling factor.

### Changing the Texture Units Used
1. Modify the `SCENE_COPY_UNITS` object in `src/core/render/scene-copy.ts`.
2. Update the texture binding calls within `capture()` to match the new unit indices.

## Contracts & pitfalls
- The `capture` method assumes that the `source` target is valid and its dimensions are correct for the copy operation.
- The `dispose()` method must be called to release textures held by `this.target` and `this.small`.
- `SceneCopy.resolved` relies on `source.resolve()` being sufficient to create the necessary copy when samples are present.
- The `targetLike` method manages the internal `this.target` instance; if the color changes, `dispose()` is called before creating a new target.

## Configuration
No configuration.
