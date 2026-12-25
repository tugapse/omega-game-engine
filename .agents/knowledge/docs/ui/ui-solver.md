# UiSolver (`src/ui/ui-solver.ts`)

This file is responsible for traversing a scene graph (represented by `SceneEntity`) and calculating the final screen placement (`UiNode`) and rendering properties for all visible UI elements within a given canvas boundary.

## Look here to
- determine the final screen position and size of a UI element given its parent's boundaries.
- understand how `UiLayout` calculations affect the size of children elements.
- find the entry point to initiate the UI placement process for a root entity.
- see how scrolling (`UiScroll`) modifies the clipping and matrix transforms of elements.

## Not here
- The definition of a UI element's visual properties or interaction logic (e.g., `UiControl` behavior).
- The underlying mathematical operations for transformations (see [core/quads/affine.md](/core/quads/affine.md)).
- The structure of the scene entities themselves (see [entities/entity.md](/entities/entity.md)).

## How it works
### Solving the UI Tree
1. `UiSolver.solve(root, box, running)` is called to start the process, creating a new `UiSolver` instance.
2. The solver calls `solver.children(root, initialPlace)` to begin recursive traversal, starting with the canvas's bounding box.
3. `solver.children(entity, place)` first calls `UiSolver.childrenOf(entity.transform)` to gather all active children.
4. If `UiLayout` is active, it filters children, maps them to `UiLayoutItem` using `this.item`, calculates content size via `layout.contentSize`, and then arranges items using `layout.arrange` to populate the `boxes` map.
5. For children not handled by layout, their positions are calculated using `child.rect.boxIn(width, height, this.fit(child, width, height))`.
6. If `UiScroll` is active, the content size is set, the view is set, and the `place.matrix` and `place.clip` are adjusted based on scroll offsets and canvas bounds.
7. Finally, `this.node(child, box, place, inLayout)` is called for every child, which calculates the final transformation (`own`) and opacity, creates the `UiNode`, pushes it to `solver.nodes`, and recursively calls `this.children` for that child's subtree.

### Calculating Natural Size
1. `this.natural(entity, width)` iterates through the entity's behaviours.
2. If a `UiElement` behaviour is active, it calls `b.fitSize(width)` and updates the maximum size found using `atLeast`.
3. If `UiLayout` is active, it gathers layout children via `UiSolver.childrenOf` and calculates the required size using `layout.contentSize`.

## Changing it
### Adjusting Layout Calculation Logic
1. Modify the logic inside `this.item` to change how `w` or `h` are calculated based on `layout.direction` or `rect.fitWidth`/`rect.fitHeight`.
2. Ensure that if `rect.fitWidth` or `rect.fitHeight` is true, the call to `this.natural` correctly uses the appropriate width/height parameter.
3. If changing layout behavior, review how `UiLayout` is used in [ui/ui-layout.md](/ui/ui-layout.md) to ensure consistency.

### Modifying Scroll Clipping Behavior
1. Change the clipping logic within `solver.children` where `scroll?.active` is true.
2. Adjust how `clip` is intersected with the affine bounds (`Affine.bounds`) to change clipping behavior.
3. If changing scroll interaction, verify how `UiScroll` is configured in [ui/ui-scroll.md](/ui/ui-scroll.md).

## Contracts & pitfalls
- The calculation relies on `entity.getBehaviour(UiRect)` returning an active `UiRect` for positioning; if it returns null/inactive, the element might be skipped or grouped incorrectly.
- The recursive nature means that changes to parent boundaries (`place`) directly affect all descendants' final positions and matrices.
- The `UiSolver.frame` static counter is used for animation timing; relying on its exact value across different runs without resetting may cause visual artifacts.
- `UiSolver.childrenOf` relies on `entity.active` and `entity.show` flags on `SceneEntity` to determine visibility.

## Configuration
No configuration.
