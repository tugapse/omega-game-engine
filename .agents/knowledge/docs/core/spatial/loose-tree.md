# LooseTree (`core/spatial/loose-tree.ts`)

This file implements a loose quadtree or octree structure designed to efficiently store and query moving spherical objects based on their spatial location.

## Look here to
- How to insert a new moving sphere into the tree structure using `place(item: T)`.
- How to remove a sphere from the tree, ensuring parent counts are decremented using `remove(item: T)`.
- How to check if a sphere remains within the bounds of its current node using `stays(item: T)`.
- How to perform a spatial query against the tree using `query(views: readonly Float32Array[], visit: (item: T) => void)`.
- How to initialize the tree, specifying if it should be an octree via the `octree` constructor parameter.

## Not here
- The definition of the geometric bounding box structure: defined in `./box`.
- The specific implementation of containment checks used during querying: handled by `Boxes.contained` in `./box`.
- The top-level entry point for spatial operations: likely found in `[index.md](/index.md)`.

## How it works
### Placing an item
1. `place(item: T)` first calls `this.remove(item)` to clear any existing location.
2. It then enters a loop, calling `this.grow(item)` if the current root does not contain the item, until `this.root` is established or contains the item.
3. The item is then inserted into the deepest possible node where `node.half > SMALLEST` and `item.radius <= node.half / 2`.
4. The node's count is incremented, and the item's `node` property is set.
5. If `this.octree` is false (quadtree), `LooseTree.stretch` is called up the hierarchy to update the bounding box of ancestors.

### Removing an item
1. `remove(item: T)` retrieves the item's current node.
2. The item is deleted from the node's `items` set, and `item.node` is set to `null`.
3. The function iterates up from the node to the root, decrementing `node.count` at each level.
4. If a node's count reaches zero, it is removed from its parent's children array.
5. If the root's count becomes zero, `this.root` is set to `null`.

### Querying the tree
1. `query(views: readonly Float32Array[], visit: (item: T) => void)` initiates the traversal by calling `LooseTree.walk` on the root.
2. `LooseTree.walk` checks the relationship between the provided `views` (frustum planes) and the current `node.box` using `Boxes.contained`.
3. If the view is fully contained (`Containment.Inside`), the traversal stops down that branch.
4. If the view is partially contained (`Containment.Partly`), the traversal continues down the relevant child branches using a modified set of views (`near`).
5. The `visit` callback is executed for all items in the current node before traversing its children.

## Changing it
### Adjusting the minimum node size
1. Modify the constant `SMALLEST` to change the minimum spatial resolution for node subdivision.
2. If changing `SMALLEST` affects how `place` operates, ensure the logic in `place` correctly handles the new threshold.

### Changing the tree type logic (Quadtree vs Octree)
1. Modify the constructor logic to change the default behavior or accept a new parameter to control the dimensionality.
2. Update `LooseTree.node` to adjust the `Box` creation based on the `this.octree` flag.
3. Update `LooseTree.quarter` to change the bitwise logic for determining the quadrant/octant index based on `this.octree`.

## Contracts & pitfalls
- The `TreeItem` must contain `x`, `y`, `z`, `radius`, and `node`. The `node` property must be correctly updated by `place` and cleared by `remove`.
- The `place` method relies on `this.remove(item)` being called first; failure to do so may lead to double-counting or incorrect state.
- The `stays` method assumes the bounding box (`b`) retrieved from `item.node?.box` is accurate for the item's current position.
- The `grow` method assumes that if `this.root` is null, the initial size calculation based on `item.radius * 2` is sufficient to contain the item.

## Configuration
No configuration.
