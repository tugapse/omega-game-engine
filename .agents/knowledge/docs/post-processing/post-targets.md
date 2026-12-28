# PostTargets (`src/post-processing/post-targets.ts`)

This file manages and stores various `RenderTarget` objects required for post-processing effects, including pyramid levels, named buffers, and a dedicated depth buffer, while tracking exposure adaptation.

## Look here to
- How to generate a sequence of progressively smaller render targets for a pyramid structure?
- Where is the depth buffer for a view stored and how is it accessed?
- How should I ensure all allocated `RenderTarget`s are cleaned up when done?
- How is the automatic exposure adaptation state tracked across frames?

## Not here
- The definition or implementation of `RenderTarget` itself: see [core/render/render-target.md](/core/render/render-target.md).
- The specific logic for automatic exposure calculation: this file only holds the `Adaptation` state.

## How it works
### Creating a Render Target Pyramid
1. Call `pyramid(width, height, count, color)` to generate an array of `RenderTarget`s.
2. If the existing `this.smaller[0]` has a different color, `this.drop()` is called to dispose of old targets.
3. Existing targets in `this.smaller` beyond `count` are disposed of.
4. A loop iterates `count` times, calculating dimensions ($w = width / 2^i, h = height / 2^i$).
5. For each iteration, a `RenderTarget` is created or retrieved (using `this.smaller[i] ??= ...`) and resized to the calculated dimensions.
6. The resulting array of `RenderTarget`s is returned.

### Storing a Named Picture Target
1. Call `picture(name, width, height, color)` to get or create a named `RenderTarget`.
2. It checks if a target exists for `name` and if its color matches the input `color`.
3. If the color differs, the existing target is disposed, and a new `RenderTarget` is created and stored in `this.named`.
4. The target is resized to the input `width` and `height`, and returned.

### Obtaining a Small Depth Target
1. Call `smallDepth(width, height)` to get or create the dedicated depth buffer.
2. If `this.depth` is null, a new `RenderTarget` is created for depth (with `color: null`).
3. The existing `this.depth` is resized to the input dimensions and returned.

### Cleanup
1. Call `dispose()` to clean up all resources.
2. `dispose()` calls `this.drop()` to dispose of all targets in `this.smaller`.
3. `dispose()` then iterates over `this.named.values()` and disposes of each target, clearing the map.

## Changing it
### Modifying Pyramid Generation Logic
1. Adjust the logic inside `pyramid` to change how dimensions are calculated (e.g., changing the division factor).
2. If the disposal logic needs to change, modify the `this.drop()` private method.
3. Ensure that any calling code respects the return type `RenderTarget[]` and the required `color` parameter.

### Changing Named Target Behavior
1. Modify the condition in `picture` to alter when an existing target is replaced (e.g., basing the decision on size instead of color).
2. If the disposal mechanism for named targets needs adjustment, modify the `dispose` method.
3. Ensure that any code relying on a specific `name` key continues to function correctly.

## Contracts & pitfalls
- The `pyramid` method assumes that if `this.smaller[0]` exists, its color is the primary determinant for whether a full reset is needed.
- The `picture` method relies on the `color` property of the `RenderTarget` to decide if an existing named buffer should be reused or replaced.
- The `dispose` method must be called explicitly to prevent memory leaks of `RenderTarget` resources.
- The `Adaptation` object tracks exposure state; changes to how `latest` or `at` are updated must be coordinated with the system that consumes this state.

## Configuration
No configuration.
