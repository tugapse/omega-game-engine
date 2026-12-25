# UiRect (`src/ui/ui-rect.ts`)

This file defines the `UiRect` class, which represents a UI element whose position and size are determined relative to two corner anchors within its parent container.

## Look here to
- How to calculate the absolute position and size of a `UiRect` given parent dimensions?
- How to programmatically set the anchors and size of a `UiRect` based on a calculated bounding box?
- What are the default values for `anchorMin`, `anchorMax`, and `pivot` in a new `UiRect`?
- How to use the `anchorTo` method to snap the element to specific sides or corners?
- What properties control whether the element's size adjusts to its content (`fitWidth`/`fitHeight`)?

## Not here
- The definition of the base class `UiBehaviour` ([./ui-behaviour.md](/src/ui/ui-behaviour.md)).
- The definition of the `UiPoint` or `UiBox` structures.

## How it works
### Instantiating a UiRect
1. Call `UiRect.instanciate()` to create a new instance.
2. The instance initializes with default values for `anchorMin` (0.5, 0.5), `anchorMax` (0.5, 0.5), `pivot` (0.5, 0.5), `position` (0, 0), and `size` (160, 48).

### Calculating Box in Parent
1. Call `boxIn(width, height, fit?)` on the instance.
2. This calls the private helper `along('x', width, fit?.x)` and `along('y', height, fit?.y)`.
3. `along` calculates the starting position (`start`) and the resulting length (`length`) for a given axis, considering the anchors, parent size, and optional `fit` value.
4. The result is returned as a `UiBox`.

### Setting Box in Parent
1. Call `setBox(box, parent)` on the instance.
2. This iterates over 'x' and 'y', calling the private `place` function.
3. `place` uses the provided `box` dimensions and the `parent` size to update `this.size[axis]` and `this.position[axis]` based on the element's anchors and pivot.

### Anchoring to a Side/Corner
1. Call `anchorTo(anchor, margin?)` on the instance.
2. This determines the correct axis indices ('x' or 'y') based on the `UiAnchor` string.
3. It then calls the private `set` function for both 'x' and 'y'.
4. `set` updates `anchorMin`, `anchorMax`, and `pivot` based on whether the anchor is a 'stretch' type, and adjusts `size` and `position` accordingly.

## Changing it
### Changing the default size of a new UiRect
1. Modify the initial value of `size: UiPoint = { x: 160, y: 48 };` within `UiRect`.
2. If the change affects how the element is laid out, ensure any consuming code that relies on the default size is updated.

### Implementing custom anchor logic
1. Modify the private `along` method to change how `length` is calculated when `fit` is provided.
2. If the change affects how `boxIn` is used, update the documentation or tests for `boxIn`.

## Contracts & pitfalls
- The `UiRect`'s position and size are calculated relative to the parent's dimensions, using `anchorMin` and `anchorMax` as ratios (0 to 1) of the parent size.
- The `position` property is an offset from the calculated anchor point, scaled by the pivot.
- `setBox` relies on the input `box` dimensions being consistent with the parent's scale; incorrect inputs can lead to unexpected size/position values.
- `anchorTo` uses specific string parsing logic (`anchor.startsWith('stretch')`) which must be maintained if new anchor types are added.

## Configuration
No configuration.
