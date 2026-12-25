# QuadTree (`core/spatial/quad-tree.ts`)

This file implements a QuadTree data structure optimized for storing static items based on their spatial extent (Box), allowing for efficient querying of which items are visible within given view frustums.

## Look here to
- How do I query the QuadTree to find items visible in a set of views?
- Where is the maximum recursion depth (`MAX_DEPTH`) controlled?
- How is the initial set of items used to construct the tree structure?
- What determines if a node splits into children during construction?

## Not here
- The definition of `Box` or `Boxes` operations: found in `./box`.
- The definition of `Containment` enum: found in `./box`.
- The specific geometry of the view frustums: provided as `Float32Array[]` input to `query`.

## How it works
### Building the Tree
1. The `QuadTree` constructor takes an array of `T` items and calls `build` starting at depth 0.
2. `build` calculates the bounding `Box` encompassing all provided items.
3. If the item count is less than or equal to `leafSize` or `depth` reaches `MAX_DEPTH` (12), a leaf node is returned containing the items.
4. Otherwise, the items are distributed into four quadrants based on the center point of the bounding box.
5. If only one quadrant receives items (`filled.length === 1`), the structure stops splitting and returns a leaf node.
6. Otherwise, the function recursively calls `build` for each non-empty quadrant to create child nodes.

### Querying Visibility
1. The `query` method starts by calling `walk` on the `root` node, passing the `views` and the `visit` callback.
2. `walk` first checks `QuadTree.partly(node.box, views)`:
    - If it returns `true`, the entire node box is contained within at least one view, and `QuadTree.all` is called to visit all items in that branch.
    - If it returns an array of planes (`near.length > 0`), the node is partially visible.
3. If partially visible, the function iterates over `node.items`, checking if each item is partly visible against the relevant planes (`QuadTree.partly(item.box, near)`). If visible, the `visit` callback is executed.
4. Finally, `walk` recursively calls itself on each `child` node using the calculated partial visibility planes (`near`).

## Changing it
### Adjusting the Leaf Size
1. Modify the `leafSize` parameter in the `QuadTree` constructor call site.
2. If changing the default, update the `leafSize` default value in the constructor signature.

### Changing Maximum Depth
1. Modify the `MAX_DEPTH` constant at the top of the file.

## Contracts & pitfalls
- The QuadTree assumes items are static and do not move after construction.
- The `build` logic relies on the assumption that if only one quadrant receives items, splitting is unnecessary, preventing infinite recursion in degenerate cases.
- The `query` method relies on `QuadTree.partly` correctly identifying containment or partial overlap against the provided view planes.
- The initial bounding box calculation in `build` uses `Boxes.empty()` and `Boxes.include`, which must correctly aggregate all item boxes.

## Configuration
No configuration.
