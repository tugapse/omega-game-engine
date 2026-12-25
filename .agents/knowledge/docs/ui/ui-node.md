# UiNode (`src/ui/ui-node.ts`)

This file defines the `UiNode` interface, which describes a visual element placed on a canvas, detailing its geometric properties, hierarchical relationships, and rendering constraints.

## Look here to
- What properties define the spatial relationship between a `UiNode` and its parent?
- How is the transformation matrix (`matrix` and `space`) calculated or used for a `UiNode`?
- What is the difference between `x`/`y` and `room` for a `UiNode`?
- How is visibility determined for a `UiNode` using `clip`?

## Not here
- The definition of `SceneEntity`: See [entities/entity.md](/entities/entity.md).
- The structure of `UiRect`: See [ui/ui-rect.md](/ui/ui-rect.md).
- The implementation details of `AffineMatrix`: See [core/quads/affine.md](/core/quads/affine.md).
- The implementation details of `QuadClip`: See [core/quads/quad-batch.md](/core/quads/quad-batch.md).

## How it works
Definitions only: no runtime flow. The `UiNode` interface defines the structure for an element on the canvas, including its position (`x`, `y`, `room`), size (`width`, `height`), parent reference (`parent`), transformation matrices (`matrix`, `space`), and clipping area (`clip`).

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- `parent` being `null` signifies the node is directly on the canvas.
- `inLayout` dictates whether the node's position is set by layout logic rather than anchors.
- The `matrix` transforms from the node's local space to the canvas space, while `space` transforms from the parent's space to the canvas space.

## Configuration
No configuration.
